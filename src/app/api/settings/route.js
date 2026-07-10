import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.from('settings').select('*');
  return NextResponse.json(data || []);
}

export async function PUT(request) {
  const supabase = getSupabaseAdmin();
  const settings = await request.json();

  for (const [key, value] of Object.entries(settings)) {
    await supabase
      .from('settings')
      .upsert({ key, value }, { onConflict: 'key' });
  }

  return NextResponse.json({ success: true });
}
