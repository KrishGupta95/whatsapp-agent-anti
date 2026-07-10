import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { sendTextMessage } from '@/lib/whatsapp';

export async function POST(request, { params }) {
  const { phone } = params;
  const { message } = await request.json();
  const supabase = getSupabaseAdmin();

  // Get chat
  const { data: chat } = await supabase
    .from('chats')
    .select('id, mode')
    .eq('phone', phone)
    .single();

  if (!chat) {
    return NextResponse.json({ error: 'Chat not found' }, { status: 404 });
  }

  // Send via WhatsApp
  await sendTextMessage(phone, message);

  // Store message
  await supabase.from('messages').insert({
    chat_id: chat.id,
    role: 'admin',
    content: message,
  });

  return NextResponse.json({ success: true });
}
