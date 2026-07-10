import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET() {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase
    .from('meetings')
    .select('*')
    .order('meeting_date', { ascending: true })
    .order('meeting_time', { ascending: true });
  return NextResponse.json(data || []);
}
