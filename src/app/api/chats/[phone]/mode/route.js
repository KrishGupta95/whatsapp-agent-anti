import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request, { params }) {
  const { phone } = params;
  const { mode } = await request.json();
  const supabase = getSupabaseAdmin();

  const updates = { mode };

  // If returning to AI, update status too
  if (mode === 'ai') {
    updates.status = 'AI Active';
    // Resolve open escalations
    const { data: chat } = await supabase.from('chats').select('id').eq('phone', phone).single();
    if (chat) {
      await supabase.from('escalations').update({ resolved: true }).eq('chat_id', chat.id).eq('resolved', false);
    }
  }

  await supabase.from('chats').update(updates).eq('phone', phone);

  return NextResponse.json({ success: true });
}
