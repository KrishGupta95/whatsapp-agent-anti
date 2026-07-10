import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendTextMessage, sendImageMessage, sendListMessage, downloadMedia, markAsRead } from '@/lib/whatsapp';
import { generateResponse, transcribeAudio, detectGuessing } from '@/lib/gemini';
import { matchProperties, logUnmetDemand, getPropertyById, getHeroImage, getGalleryImages, formatPropertyListItem, formatPropertyFacts } from '@/lib/matching';
import { detectLanguage, getMissingIntake, extractIntakeFromMessage, updateIntake, getIntakeQuestion, isDirectMeetingRequest } from '@/lib/intake';
import { shouldEscalateFromMessage, shouldEscalateFromAIResponse, triggerEscalation } from '@/lib/escalation';
import { checkAvailability, createMeeting, parseDateTimeFromMessage } from '@/lib/meetings';

// GET — Meta webhook verification
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
}

// POST — incoming messages
export async function POST(request) {
  try {
    const body = await request.json();

    // Meta sends various webhook events — only process messages
    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;

    if (!value?.messages?.[0]) {
      // Status update or other non-message event
      return NextResponse.json({ status: 'ok' });
    }

    const message = value.messages[0];
    const phone = message.from;
    const messageId = message.id;

    // Mark as read immediately
    markAsRead(messageId).catch(() => {});

    // Get or create chat
    const chat = await getOrCreateChat(phone);

    // Extract message text
    let messageText = '';
    let isVoiceNote = false;

    if (message.type === 'text') {
      messageText = message.text.body;
    } else if (message.type === 'audio') {
      // Voice note — transcribe
      isVoiceNote = true;
      try {
        const { buffer, mimeType } = await downloadMedia(message.audio.id);
        const { text, isUnclear } = await transcribeAudio(buffer, mimeType);

        if (isUnclear) {
          // Ask client to clarify (once)
          if (chat.last_unclear_voice) {
            // Second unclear attempt — escalate
            await storeMessage(chat.id, 'client', '[Voice note - unclear]');
            const handoffMsg = chat.language === 'hi'
              ? "मैं आपको आगे की सहायता के लिए अपने सीनियर से जोड़ रहा हूँ — वे जल्द ही आपसे संपर्क करेंगे।"
              : "I'm connecting you with my senior for further assistance on this — they'll get back to you shortly.";
            await triggerEscalation(chat.id, phone, 'Repeated unclear voice notes', '[Voice note - unclear]', chat.language);
            return NextResponse.json({ status: 'ok' });
          }
          // First unclear — ask to clarify
          await storeMessage(chat.id, 'client', '[Voice note - unclear]');
          const clarifyMsg = chat.language === 'hi'
            ? "मुझे आपका वॉइस मैसेज स्पष्ट नहीं समझ आया। क्या आप टाइप करके बता सकते हैं?"
            : "I couldn't clearly understand your voice message. Could you please type your question instead?";
          await sendTextMessage(phone, clarifyMsg);
          await storeMessage(chat.id, 'ai', clarifyMsg);
          await updateChatField(chat.id, { last_unclear_voice: true });
          return NextResponse.json({ status: 'ok' });
        }

        messageText = text;
        // Clear unclear flag on successful transcription
        if (chat.last_unclear_voice) {
          await updateChatField(chat.id, { last_unclear_voice: false });
        }
      } catch (err) {
        console.error('Voice note transcription error:', err);
        messageText = '';
      }
    } else if (message.type === 'interactive') {
      // Interactive list reply (property selection)
      messageText = message.interactive?.list_reply?.id || message.interactive?.button_reply?.id || '';

      // If it's a property selection ID (UUID)
      if (messageText.match(/^[0-9a-f-]{36}$/)) {
        await handlePropertySelection(chat, phone, messageText);
        return NextResponse.json({ status: 'ok' });
      }
    } else {
      // Unsupported message type — acknowledge
      return NextResponse.json({ status: 'ok' });
    }

    if (!messageText) return NextResponse.json({ status: 'ok' });

    // Store client message
    await storeMessage(chat.id, 'client', messageText);

    // Update last_message_at
    await updateChatField(chat.id, { last_message_at: new Date().toISOString() });

    // If chat is in human mode — don't auto-reply
    if (chat.mode === 'human') {
      return NextResponse.json({ status: 'ok' });
    }

    // Detect language on first substantive message
    if (!chat.language) {
      const lang = detectLanguage(messageText);
      await updateChatField(chat.id, { language: lang });
      chat.language = lang;
    }

    // Check for escalation keywords FIRST (before AI processes)
    const msgEscalation = shouldEscalateFromMessage(messageText);
    if (msgEscalation.escalate) {
      await storeMessage(chat.id, 'client', messageText);
      await triggerEscalation(chat.id, phone, msgEscalation.reason, messageText, chat.language);
      return NextResponse.json({ status: 'ok' });
    }

    // Check for direct meeting request
    if (isDirectMeetingRequest(messageText)) {
      await handleMeetingRequest(chat, phone, messageText);
      return NextResponse.json({ status: 'ok' });
    }

    // Run intake flow if not complete
    if (!chat.intake_complete) {
      await handleIntake(chat, phone, messageText);
      return NextResponse.json({ status: 'ok' });
    }

    // Intake complete — handle as property query or general conversation
    await handleConversation(chat, phone, messageText);

    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    console.error('Webhook error:', err);
    return NextResponse.json({ status: 'error' }, { status: 200 }); // Always 200 to Meta
  }
}

// --- Handler Functions ---

async function getOrCreateChat(phone) {
  const supabase = getSupabaseAdmin();

  const { data: existing } = await supabase
    .from('chats')
    .select('*')
    .eq('phone', phone)
    .single();

  if (existing) return existing;

  // New chat
  const { data: newChat } = await supabase
    .from('chats')
    .insert({ phone, status: 'New' })
    .select()
    .single();

  return newChat;
}

async function handleIntake(chat, phone, messageText) {
  const extracted = extractIntakeFromMessage(messageText);

  if (Object.keys(extracted).length > 0) {
    const updated = await updateIntake(chat.id, extracted);

    if (updated.intake_complete) {
      // Intake done — search properties
      await handlePropertySearch(chat, phone, updated);
      return;
    }

    // Still missing some info
    const missing = getMissingIntake(updated);
    const question = getIntakeQuestion(missing, chat.language);
    await sendTextMessage(phone, question);
    await storeMessage(chat.id, 'ai', question);
    return;
  }

  // Couldn't extract anything — check if returning client
  if (chat.budget || chat.preferred_area) {
    // Returning client with partial info
    const confirmMsg = chat.language === 'hi'
      ? `क्या आप अभी भी ${chat.preferred_area || '...'} में, ₹${chat.budget ? Number(chat.budget).toLocaleString('en-IN') : '...'} के आसपास देख रहे हैं?`
      : `Still looking in ${chat.preferred_area || '...'}, around ₹${chat.budget ? Number(chat.budget).toLocaleString('en-IN') : '...'}?`;
    await sendTextMessage(phone, confirmMsg);
    await storeMessage(chat.id, 'ai', confirmMsg);
    return;
  }

  // Truly new contact — send welcome
  const welcome = getIntakeQuestion(['budget', 'area', 'bhk'], chat.language || 'en');
  await sendTextMessage(phone, welcome);
  await storeMessage(chat.id, 'ai', welcome);
  await updateChatField(chat.id, { status: 'AI Active' });
}

async function handlePropertySearch(chat, phone, preferences) {
  const results = await matchProperties(
    preferences.preferred_area,
    preferences.preferred_bhk,
    preferences.budget
  );

  if (results.length === 0) {
    // No matches — log unmet demand
    await logUnmetDemand(chat.id, preferences.preferred_area, preferences.budget, preferences.preferred_bhk);
    await updateChatField(chat.id, { status: 'No Inventory Match' });

    const noMatchMsg = chat.language === 'hi'
      ? `इस समय ${preferences.preferred_area} में ${preferences.preferred_bhk} ₹${Number(preferences.budget).toLocaleString('en-IN')} के बजट में कोई प्रॉपर्टी उपलब्ध नहीं है। जैसे ही कोई नई प्रॉपर्टी आएगी, मैं आपको बताऊंगा।`
      : `No ${preferences.preferred_bhk} properties are currently available in ${preferences.preferred_area} within ₹${Number(preferences.budget).toLocaleString('en-IN')}. I'll notify you as soon as something matching comes up.`;
    await sendTextMessage(phone, noMatchMsg);
    await storeMessage(chat.id, 'ai', noMatchMsg);
    return;
  }

  // Send as interactive list
  const sections = [{
    title: 'Matching Properties',
    rows: results.map(formatPropertyListItem),
  }];

  const bodyText = chat.language === 'hi'
    ? `आपकी पसंद के अनुसार ${results.length} प्रॉपर्टी मिली हैं। नीचे से चुनें:`
    : `Found ${results.length} properties matching your preferences. Select one for details:`;

  await sendListMessage(phone, bodyText, 'View Properties', sections);
  await storeMessage(chat.id, 'ai', `[Sent ${results.length} property options as interactive list]`);
}

async function handlePropertySelection(chat, phone, propertyId) {
  const property = await getPropertyById(propertyId);
  if (!property) {
    await sendTextMessage(phone, 'Sorry, that property is no longer available.');
    return;
  }

  // Update current property in chat
  await updateChatField(chat.id, { current_property_id: propertyId, question_count: 0 });

  // Send hero image + facts
  const heroImage = getHeroImage(property);
  const facts = formatPropertyFacts(property);

  if (heroImage) {
    await sendImageMessage(phone, heroImage.image_url, facts);
  } else {
    await sendTextMessage(phone, facts);
  }
  await storeMessage(chat.id, 'ai', `[Sent property details: ${property.title}]\n${facts}`);

  // Proactive next step
  const nextStepMsg = chat.language === 'hi'
    ? "क्या आप इस प्रॉपर्टी के और फोटो देखना चाहेंगे? या फिर एक साइट विजिट बुक करें? 🏠"
    : "Would you like to see more photos of this property? Or would you like to book a site visit? 🏠";
  await sendTextMessage(phone, nextStepMsg);
  await storeMessage(chat.id, 'ai', nextStepMsg);
}

async function handleConversation(chat, phone, messageText) {
  const supabase = getSupabaseAdmin();

  // Check if asking for more images
  if (/\b(more|aur|और|photos?|images?|pictures?|gallery|tasveer|pics)\b/i.test(messageText) && chat.current_property_id) {
    const property = await getPropertyById(chat.current_property_id);
    if (property) {
      const { images, hasMore, total } = getGalleryImages(property, 0, 3);
      if (images.length > 0) {
        for (const img of images) {
          await sendImageMessage(phone, img.image_url);
        }
        if (hasMore) {
          const moreMsg = chat.language === 'hi'
            ? `${total - 3} और फोटो हैं। और देखना चाहेंगे?`
            : `${total - 3} more photos available. Want to see more?`;
          await sendTextMessage(phone, moreMsg);
          await storeMessage(chat.id, 'ai', moreMsg);
        }
        return;
      }
    }
  }

  // Increment question count for current property
  if (chat.current_property_id) {
    const newCount = (chat.question_count || 0) + 1;
    await updateChatField(chat.id, { question_count: newCount });

    // Question count trigger for visit offer (> 5)
    if (newCount === 6) {
      // Let AI handle this with a flag
      chat.offer_visit = true;
    }
  }

  // Get system prompt
  const { data: promptSetting } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'system_prompt')
    .single();

  const systemPrompt = promptSetting?.value || 'You are a helpful real estate assistant.';

  // Get chat history (last 20)
  const { data: history } = await supabase
    .from('messages')
    .select('role, content')
    .eq('chat_id', chat.id)
    .order('created_at', { ascending: false })
    .limit(20);

  const chatHistory = (history || []).reverse();

  // Get property context
  let propertyContext = [];
  if (chat.current_property_id) {
    const prop = await getPropertyById(chat.current_property_id);
    if (prop) propertyContext.push(prop);
  }

  // If intake is complete, also include matches for their preferences
  if (chat.intake_complete && propertyContext.length === 0) {
    propertyContext = await matchProperties(chat.preferred_area, chat.preferred_bhk, chat.budget);
  }

  // Add visit offer flag to prompt if triggered
  let augmentedPrompt = systemPrompt;
  if (chat.offer_visit) {
    augmentedPrompt += '\n\nSYSTEM FLAG: The client has asked more than 5 questions about this property. Proactively offer a site visit using a warm, professional message.';
  }

  // Generate AI response
  const aiResponse = await generateResponse(augmentedPrompt, chatHistory, propertyContext, messageText);

  // Code-level escalation check on AI response
  const aiEscalation = shouldEscalateFromAIResponse(aiResponse);
  const guessingDetected = detectGuessing(aiResponse, propertyContext);

  if (aiEscalation.escalate || guessingDetected) {
    await triggerEscalation(
      chat.id, phone,
      aiEscalation.escalate ? aiEscalation.reason : 'AI response showed signs of guessing',
      messageText,
      chat.language
    );
    return;
  }

  // Send AI response
  await sendTextMessage(phone, aiResponse);
  await storeMessage(chat.id, 'ai', aiResponse);
}

async function handleMeetingRequest(chat, phone, messageText) {
  const supabase = getSupabaseAdmin();

  // Check if we need client name
  if (!chat.client_name) {
    const nameMsg = chat.language === 'hi'
      ? "बिल्कुल! विजिट बुक करने के लिए, कृपया अपना नाम बताइए।"
      : "Absolutely! To book a visit, could you please share your name?";
    await sendTextMessage(phone, nameMsg);
    await storeMessage(chat.id, 'ai', nameMsg);
    // ponytail: store state as a simple flag
    await updateChatField(chat.id, { awaiting_name_for_meeting: true });
    return;
  }

  // Parse date/time from message
  const { date, time } = parseDateTimeFromMessage(messageText);

  if (!date || !time) {
    const dtMsg = chat.language === 'hi'
      ? "कब आना चाहेंगे? कृपया तारीख और समय बताइए (जैसे: कल 3 PM, या 15/07 11 AM)"
      : "When would you like to visit? Please share your preferred date and time (e.g., tomorrow 3 PM, or 15/07 11 AM)";
    await sendTextMessage(phone, dtMsg);
    await storeMessage(chat.id, 'ai', dtMsg);
    return;
  }

  // Check availability
  const availability = await checkAvailability(date, time);

  if (!availability.available) {
    let altMsg = chat.language === 'hi'
      ? `${availability.reason}। ये समय उपलब्ध हैं:`
      : `${availability.reason}. These slots are available:`;

    if (availability.suggestions?.length > 0) {
      altMsg += '\n' + availability.suggestions.map((s, i) =>
        `${i + 1}. ${s.date} at ${s.time}`
      ).join('\n');
    }
    await sendTextMessage(phone, altMsg);
    await storeMessage(chat.id, 'ai', altMsg);
    return;
  }

  // Book meeting
  const { data: meeting, error } = await createMeeting(
    chat.id,
    chat.client_name,
    chat.phone,
    chat.current_property_id,
    date,
    time
  );

  if (error) {
    console.error('Meeting creation error:', error);
    const errMsg = chat.language === 'hi'
      ? "बुकिंग में कोई समस्या हुई। कृपया दोबारा कोशिश करें।"
      : "There was an issue booking the visit. Please try again.";
    await sendTextMessage(phone, errMsg);
    return;
  }

  const confirmMsg = chat.language === 'hi'
    ? `✅ विजिट बुक हो गई!\n\n📅 ${date}\n⏰ ${time}\n\nमिलते हैं! 🏠`
    : `✅ Visit booked!\n\n📅 ${date}\n⏰ ${time}\n\nLooking forward to seeing you! 🏠`;
  await sendTextMessage(phone, confirmMsg);
  await storeMessage(chat.id, 'ai', confirmMsg);
}

// --- Utility Functions ---

async function storeMessage(chatId, role, content) {
  const supabase = getSupabaseAdmin();
  await supabase.from('messages').insert({ chat_id: chatId, role, content });
}

async function updateChatField(chatId, updates) {
  const supabase = getSupabaseAdmin();
  await supabase.from('chats').update(updates).eq('id', chatId);
}
