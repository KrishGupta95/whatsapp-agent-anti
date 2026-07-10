import { getSupabaseAdmin } from './supabase';

// Check meeting availability against existing bookings + business hours
export async function checkAvailability(date, time, excludeMeetingId = null) {
  const supabase = getSupabaseAdmin();

  // Get business hours settings
  const { data: settings } = await supabase
    .from('settings')
    .select('key, value')
    .in('key', ['business_hours_start', 'business_hours_end', 'working_days']);

  const config = {};
  (settings || []).forEach(s => { config[s.key] = s.value; });

  const startHour = config.business_hours_start || '10:00';
  const endHour = config.business_hours_end || '19:00';
  const workingDays = (config.working_days || 'Mon,Tue,Wed,Thu,Fri,Sat').split(',');

  // Check working day
  const dateObj = new Date(date);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayName = dayNames[dateObj.getDay()];

  if (!workingDays.includes(dayName)) {
    return { available: false, reason: `${dayName} is not a working day`, suggestions: await getSuggestions(date, startHour, endHour, workingDays) };
  }

  // Check business hours
  if (time < startHour || time >= endHour) {
    return { available: false, reason: `Outside business hours (${startHour} - ${endHour})`, suggestions: await getSuggestions(date, startHour, endHour, workingDays) };
  }

  // Check existing meetings (1 hour buffer)
  let query = supabase
    .from('meetings')
    .select('id, meeting_date, meeting_time')
    .eq('meeting_date', date)
    .in('status', ['confirmed', 'pending']);

  if (excludeMeetingId) {
    query = query.neq('id', excludeMeetingId);
  }

  const { data: existing } = await query;

  if (existing && existing.length > 0) {
    // Check for conflicts within 1 hour
    const requestedMinutes = timeToMinutes(time);
    const conflict = existing.find(m => {
      const existingMinutes = timeToMinutes(m.meeting_time);
      return Math.abs(requestedMinutes - existingMinutes) < 60;
    });

    if (conflict) {
      return { available: false, reason: 'Time slot conflicts with an existing meeting', suggestions: await getSuggestions(date, startHour, endHour, workingDays, existing) };
    }
  }

  return { available: true };
}

// Suggest 2-3 nearest open slots
async function getSuggestions(date, startHour, endHour, workingDays, existingMeetings = []) {
  const suggestions = [];
  const startMin = timeToMinutes(startHour);
  const endMin = timeToMinutes(endHour);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  // Try slots on same day first, then next days
  for (let dayOffset = 0; dayOffset < 7 && suggestions.length < 3; dayOffset++) {
    const checkDate = new Date(date);
    checkDate.setDate(checkDate.getDate() + dayOffset);
    const dayName = dayNames[checkDate.getDay()];

    if (!workingDays.includes(dayName)) continue;

    const dateStr = checkDate.toISOString().split('T')[0];

    // Get existing meetings for this date
    const dayMeetings = dayOffset === 0 ? existingMeetings : [];

    // Try hourly slots
    for (let min = startMin; min < endMin - 30 && suggestions.length < 3; min += 60) {
      const slotTime = minutesToTime(min);
      const conflict = dayMeetings.find(m => Math.abs(timeToMinutes(m.meeting_time) - min) < 60);
      if (!conflict) {
        suggestions.push({ date: dateStr, time: slotTime });
      }
    }
  }

  return suggestions;
}

function timeToMinutes(time) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + (m || 0);
}

function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

// Create a meeting
export async function createMeeting(chatId, clientName, clientPhone, propertyId, date, time) {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('meetings')
    .insert({
      chat_id: chatId,
      client_name: clientName,
      client_phone: clientPhone,
      property_id: propertyId,
      meeting_date: date,
      meeting_time: time,
      status: 'confirmed',
    })
    .select()
    .single();

  return { data, error };
}

// Parse date/time from natural language
export function parseDateTimeFromMessage(text) {
  const now = new Date();
  let date = null;
  let time = null;

  // Time patterns
  const timeMatch = text.match(/(\d{1,2})\s*[:\.]\s*(\d{2})?\s*(am|pm)?/i) ||
                     text.match(/(\d{1,2})\s*(am|pm)/i);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1]);
    const minutes = timeMatch[2] && !timeMatch[2].match(/am|pm/i) ? parseInt(timeMatch[2]) : 0;
    const ampm = timeMatch[3] || timeMatch[2];
    if (ampm && /pm/i.test(ampm) && hour < 12) hour += 12;
    if (ampm && /am/i.test(ampm) && hour === 12) hour = 0;
    time = `${String(hour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  }

  // Date patterns
  if (/\b(today|aaj)\b/i.test(text)) {
    date = now.toISOString().split('T')[0];
  } else if (/\b(tomorrow|kal)\b/i.test(text)) {
    const tmr = new Date(now);
    tmr.setDate(tmr.getDate() + 1);
    date = tmr.toISOString().split('T')[0];
  } else {
    // DD/MM or DD-MM format
    const dateMatch = text.match(/(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/);
    if (dateMatch) {
      const day = parseInt(dateMatch[1]);
      const month = parseInt(dateMatch[2]) - 1;
      const year = dateMatch[3] ? (dateMatch[3].length === 2 ? 2000 + parseInt(dateMatch[3]) : parseInt(dateMatch[3])) : now.getFullYear();
      const d = new Date(year, month, day);
      date = d.toISOString().split('T')[0];
    }
  }

  return { date, time };
}
