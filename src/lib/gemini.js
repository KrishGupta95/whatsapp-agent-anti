import { GoogleGenerativeAI } from '@google/generative-ai';

let genAI = null;

function getGenAI() {
  if (!genAI) {
    genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  }
  return genAI;
}

// Generate AI response with system prompt + property context + chat history
export async function generateResponse(systemPrompt, chatHistory, propertyContext, userMessage) {
  const model = getGenAI().getGenerativeModel({ model: 'gemini-2.5-flash' });

  // Build context parts
  let contextParts = [];

  if (propertyContext && propertyContext.length > 0) {
    const propText = propertyContext.map(p => formatPropertyForAI(p)).join('\n---\n');
    contextParts.push(`AVAILABLE PROPERTY DATA FOR THIS CONVERSATION:\n${propText}`);
  }

  if (chatHistory && chatHistory.length > 0) {
    const historyText = chatHistory.map(m =>
      `${m.role === 'client' ? 'Client' : m.role === 'admin' ? 'Admin' : 'You'}: ${m.content}`
    ).join('\n');
    contextParts.push(`CONVERSATION HISTORY:\n${historyText}`);
  }

  const fullPrompt = [
    systemPrompt,
    ...contextParts,
    `Client's latest message: ${userMessage}`,
    'Your reply (follow all rules above):'
  ].join('\n\n');

  const result = await model.generateContent(fullPrompt);
  const response = result.response;
  return response.text();
}

// Format a property record into a text block for the AI
function formatPropertyForAI(property) {
  const lines = [
    `Title: ${property.title}`,
    `Locality/Area: ${property.locality}`,
    `Price: ₹${property.price}`,
    `BHK/Config: ${property.bhk_config}`,
  ];
  if (property.carpet_area) lines.push(`Carpet Area: ${property.carpet_area} ${property.carpet_area_unit || 'sq ft'}`);
  lines.push(`Status: ${property.status}`);
  if (property.possession_date) lines.push(`Possession Date: ${property.possession_date}`);
  if (property.description) lines.push(`Description: ${property.description}`);
  if (property.brochure_text) lines.push(`Brochure Details: ${property.brochure_text}`);
  if (property.video_caption) lines.push(`Video Description: ${property.video_caption}`);
  return lines.join('\n');
}

// Transcribe voice note audio using Gemini's audio understanding
export async function transcribeAudio(audioBuffer, mimeType) {
  const model = getGenAI().getGenerativeModel({ model: 'gemini-2.5-flash' });

  const audioBase64 = audioBuffer.toString('base64');

  const result = await model.generateContent([
    {
      inlineData: {
        mimeType: mimeType || 'audio/ogg',
        data: audioBase64,
      },
    },
    'Transcribe this audio message exactly as spoken. If the audio is unclear or unintelligible, respond with exactly: [UNCLEAR]. Output only the transcription, nothing else.',
  ]);

  const text = result.response.text().trim();
  return {
    text,
    isUnclear: text === '[UNCLEAR]' || text.includes('[UNCLEAR]'),
  };
}

// Check if AI response contains signs it's guessing (code-level safety net)
export function detectGuessing(aiResponse, propertyData) {
  // Patterns that suggest the AI is guessing despite instructions
  const guessPatterns = [
    /i think/i,
    /i believe/i,
    /i'm not sure/i,
    /approximately/i,
    /around \₹/i,
    /estimated/i,
    /probably/i,
    /might be/i,
    /could be around/i,
    /i assume/i,
  ];

  for (const pattern of guessPatterns) {
    if (pattern.test(aiResponse)) return true;
  }

  // Check if AI mentions a price not in any property data
  const priceMatches = aiResponse.match(/₹[\d,]+/g) || [];
  if (propertyData && propertyData.length > 0 && priceMatches.length > 0) {
    const knownPrices = propertyData.map(p => `₹${p.price}`);
    for (const mentioned of priceMatches) {
      const cleanMentioned = mentioned.replace(/,/g, '');
      if (!knownPrices.some(kp => kp.replace(/,/g, '') === cleanMentioned)) {
        return true; // AI mentioned a price not in data
      }
    }
  }

  return false;
}

export { formatPropertyForAI };
