import { getSupabaseAdmin } from './supabase';

// Parse budget from text (handles Indian number formats)
export function parseBudget(text) {
  const t = text.toLowerCase().replace(/,/g, '');

  // "50 lakh", "50L", "1 crore", "1cr", "1.5 cr"
  let match;

  match = t.match(/([\d.]+)\s*(crore|cr|करोड़)/i);
  if (match) return parseFloat(match[1]) * 10000000;

  match = t.match(/([\d.]+)\s*(lakh|lac|l|लाख)/i);
  if (match) return parseFloat(match[1]) * 100000;

  match = t.match(/([\d.]+)\s*(k|हज़ार)/i);
  if (match) return parseFloat(match[1]) * 1000;

  // Plain number (assume rupees)
  match = t.match(/₹?\s*([\d.]+)/);
  if (match && parseFloat(match[1]) > 1000) return parseFloat(match[1]);

  return null;
}

// Parse BHK from text
export function parseBHK(text) {
  const match = text.match(/(\d)\s*bhk/i);
  if (match) return `${match[1]}BHK`;

  // Hindi variants
  const hindiMatch = text.match(/(\d)\s*बीएचके/i);
  if (hindiMatch) return `${hindiMatch[1]}BHK`;

  return null;
}

// Parse area from text (just returns the text — matching is fuzzy via SQL ILIKE)
export function parseArea(text) {
  // Remove common noise words
  const cleaned = text
    .replace(/\b(in|at|near|around|me|mujhe|chahiye|want|looking|for|area|locality)\b/gi, '')
    .trim();
  return cleaned.length > 1 ? cleaned : null;
}

// Detect language from first substantive message
export function detectLanguage(text) {
  // Hindi/Devanagari
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  // Marathi (also Devanagari, but different patterns - keep as hi for now)
  // Gujarati
  if (/[\u0A80-\u0AFF]/.test(text)) return 'gu';
  // Bengali
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  // Tamil
  if (/[\u0B80-\u0BFF]/.test(text)) return 'ta';
  // Telugu
  if (/[\u0C00-\u0C7F]/.test(text)) return 'te';
  // Hinglish detection (common Hindi words in Latin script)
  if (/\b(kya|hai|hain|mujhe|chahiye|kaise|kitna|kitne|bhai|yaar|acha|theek|nahi|haan|ji)\b/i.test(text)) return 'hi';

  return 'en';
}

// Determine what intake info is still missing
export function getMissingIntake(chat) {
  const missing = [];
  if (!chat.budget) missing.push('budget');
  if (!chat.preferred_area) missing.push('area');
  if (!chat.preferred_bhk) missing.push('bhk');
  return missing;
}

// Try to extract intake info from a message
export function extractIntakeFromMessage(message) {
  const extracted = {};

  const budget = parseBudget(message);
  if (budget) extracted.budget = budget;

  const bhk = parseBHK(message);
  if (bhk) extracted.preferred_bhk = bhk;

  // Area is tricky — only extract if no budget/bhk found (likely an area-only message)
  // or if it's clearly a location name
  if (!budget && !bhk) {
    const area = parseArea(message);
    if (area) extracted.preferred_area = area;
  }

  return extracted;
}

// Update chat with extracted intake and check completion
export async function updateIntake(chatId, extracted) {
  const supabase = getSupabaseAdmin();

  const updates = { ...extracted };

  // Check if intake will be complete after this update
  const { data: chat } = await supabase
    .from('chats')
    .select('budget, preferred_area, preferred_bhk')
    .eq('id', chatId)
    .single();

  const merged = { ...chat, ...updates };
  if (merged.budget && merged.preferred_area && merged.preferred_bhk) {
    updates.intake_complete = true;
    updates.status = 'Budget/Area Captured';
  }

  await supabase.from('chats').update(updates).eq('id', chatId);

  return { ...merged, intake_complete: updates.intake_complete || false };
}

// Generate intake question based on what's missing
export function getIntakeQuestion(missing, language) {
  if (missing.length === 3) {
    // First contact — ask all at once
    const msgs = {
      hi: "नमस्ते! 🙏 मैं आपकी सही प्रॉपर्टी ढूंढने में मदद करना चाहता हूँ। कृपया बताइए:\n\n1. आपका बजट कितना है?\n2. कौन सा एरिया पसंद है?\n3. कितने BHK चाहिए?",
      en: "Hello! 👋 I'd love to help you find the right property. Could you tell me:\n\n1. What's your budget?\n2. Which area/locality do you prefer?\n3. What configuration are you looking for? (e.g., 2BHK, 3BHK)",
    };
    return msgs[language] || msgs.en;
  }

  // Ask for specific missing items
  const questions = {
    budget: { hi: "आपका बजट कितना है?", en: "What's your budget?" },
    area: { hi: "कौन सा एरिया पसंद है?", en: "Which area/locality do you prefer?" },
    bhk: { hi: "कितने BHK चाहिए? (जैसे 2BHK, 3BHK)", en: "What configuration? (e.g., 2BHK, 3BHK)" },
  };

  return missing.map(m => questions[m]?.[language] || questions[m]?.en).join('\n');
}

// Check if message is a direct meeting request
export function isDirectMeetingRequest(text) {
  const meetingPatterns = [
    /\b(meet|visit|site\s*visit|dekh|dekhna|milna|mil\s*sakte|meeting|appointment)\b/i,
    /\bkya\s*hum\s*mil/i,
    /\bcan\s*we\s*meet/i,
    /\bwant\s*to\s*(see|visit)/i,
    /\bschedule\b/i,
    /\bbook\s*(a\s*)?(visit|meeting|appointment)/i,
  ];
  return meetingPatterns.some(p => p.test(text));
}
