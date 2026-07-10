import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendTextMessage } from '@/lib/whatsapp';

export async function PUT(request, { params }) {
  const { id } = params;
  const body = await request.json();
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('meetings')
    .update(body)
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // Notify client if status changed (within 24h window — best effort)
  if (body.status === 'cancelled' && data.client_phone) {
    try {
      await sendTextMessage(data.client_phone,
        `Your visit scheduled for ${data.meeting_date} at ${data.meeting_time} has been cancelled. Please contact us to reschedule.`
      );
    } catch (e) {
      console.error('Failed to notify client:', e);
    }
  }

  return NextResponse.json(data);
}
