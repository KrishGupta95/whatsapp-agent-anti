import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function POST(request, { params }) {
  const { id } = params;
  const { image_id } = await request.json();
  const supabase = getSupabaseAdmin();

  // Unset current hero
  await supabase
    .from('property_images')
    .update({ is_hero: false })
    .eq('property_id', id)
    .eq('is_hero', true);

  // Set new hero
  await supabase
    .from('property_images')
    .update({ is_hero: true })
    .eq('id', image_id);

  return NextResponse.json({ success: true });
}
