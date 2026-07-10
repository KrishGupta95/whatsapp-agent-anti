import { getSupabaseAdmin } from './supabase';
import { sendTextMessage } from './whatsapp';

// Escalation keywords that should ALWAYS trigger human handoff
const ESCALATION_KEYWORDS = [
  /\brera\b/i,
  /\blegal\b/i,
  /\bnegotiat/i,
  /\bdiscount\b/i,
  /\bbargain/i,
  /\breduc/i,  // reduce price
  /\binvestment\b/i,
  /\bregistration\b/i,
  /\bstamp\s*duty/i,
  /\bloan\b/i,
  /\bemi\b/i,
  /\bbank\b/i,
  /\btax\b/i,
  /\blawyer\b/i,
  /\badvocate\b/i,
  /\bcourt\b/i,
  /\bdispute\b/i,
  /\bkam\s*kar/i,  // Hindi: reduce price
  /\bprice.*kam/i,
  /\brate.*kam/i,
  /\bbest\s*price/i,
  /\bfinal\s*price/i,
  /\bwill.*price.*go\s*(up|down)/i,
  /\bgood\s*investment/i,
];

// Check if client message should trigger escalation
export function shouldEscalateFromMessage(clientMessage) {
  for (const pattern of ESCALATION_KEYWORDS) {
    if (pattern.test(clientMessage)) {
      return { escalate: true, reason: `Client message matched escalation keyword: ${pattern}` };
    }
  }
  return { escalate: false };
}

// Check if AI response shows signs of guessing (secondary safety net)
export function shouldEscalateFromAIResponse(aiResponse) {
  // These patterns mean the AI couldn't answer from data
  const escalationPhrases = [
    "I can't confirm this myself",
    "let me check with my senior",
    "I don't have that information",
    "not available in the data",
    "I'm unable to answer",
  ];

  for (const phrase of escalationPhrases) {
    if (aiResponse.toLowerCase().includes(phrase.toLowerCase())) {
      return { escalate: true, reason: 'AI indicated information not available' };
    }
  }
  return { escalate: false };
}

// Execute full escalation flow
export async function triggerEscalation(chatId, phone, reason, clientMessage, clientLanguage) {
  const supabase = getSupabaseAdmin();

  // 1. Switch chat to human mode
  await supabase
    .from('chats')
    .update({ mode: 'human', status: 'Escalated' })
    .eq('id', chatId);

  // 2. Log escalation
  await supabase.from('escalations').insert({
    chat_id: chatId,
    trigger_reason: reason,
    message_content: clientMessage,
  });

  // 3. Send handoff message to client
  // ponytail: simple language detection by checking if language field exists
  const handoffMessage = getHandoffMessage(clientLanguage);
  await sendTextMessage(phone, handoffMessage);

  // 4. Alert admin via WhatsApp
  const adminNumber = process.env.ADMIN_WHATSAPP_NUMBER;
  if (adminNumber) {
    await sendTextMessage(
      adminNumber,
      `⚠️ ESCALATION ALERT\n\nClient: ${phone}\nReason: ${reason}\n\nMessage: "${clientMessage}"\n\nThis chat is now in human-only mode. Check the dashboard to respond.`
    );
  }
}

// Handoff messages by language
function getHandoffMessage(language) {
  const messages = {
    hi: "मैं इसकी पुष्टि खुद नहीं कर सकता — मैं अपने सीनियर से जानकारी लेकर आपको बताता हूँ।",
    mr: "मी स्वतः याची खात्री करू शकत नाही — मी माझ्या सीनियरकडून तपासून तुम्हाला कळवतो.",
    gu: "હું પોતે આ ખાતરી ન કરી શકું — ચાલો મારા સીનિયર પાસેથી ચકાસીને તમને જણાવું.",
    default: "I can't confirm this myself — let me check with my senior and get back to you.",
  };
  return messages[language] || messages.default;
}
