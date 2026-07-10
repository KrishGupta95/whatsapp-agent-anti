import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { phone } = params;
  const supabase = getSupabaseAdmin();

  const { data: chat } = await supabase
    .from('chats')
    .select('*')
    .eq('phone', phone)
    .single();

  if (!chat) {
    return NextResponse.json({ error: 'Chat not found' }, { status: 404 });
  }

  const { data: messages } = await supabase
    .from('messages')
    .select('*')
    .eq('chat_id', chat.id)
    .order('created_at', { ascending: true });

  return NextResponse.json({ chat, messages: messages || [] });
}
