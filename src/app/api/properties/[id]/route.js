import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(request, { params }) {
  const { id } = params;
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from('properties')
    .select('*, property_images(*)')
    .eq('id', id)
    .single();

  if (error) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json(data);
}

export async function PUT(request, { params }) {
  const { id } = params;
  const supabase = getSupabaseAdmin();
  const body = await request.json();

  // Check for active chats/meetings before status change
  if (body.status && body.status !== 'Available') {
    const { data: activeChats } = await supabase
      .from('chats')
      .select('phone')
      .eq('current_property_id', id);

    const today = new Date().toISOString().split('T')[0];
    const { data: upcomingMeetings } = await supabase
      .from('meetings')
      .select('client_phone')
      .eq('property_id', id)
      .gte('meeting_date', today)
      .in('status', ['confirmed', 'pending']);

    if ((activeChats?.length > 0) || (upcomingMeetings?.length > 0)) {
      body._warning = `This property has ${activeChats?.length || 0} active chats and ${upcomingMeetings?.length || 0} upcoming visits`;
    }
  }

  const { _warning, ...updateData } = body;
  const { data, error } = await supabase
    .from('properties')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ...data, warning: _warning });
}

export async function DELETE(request, { params }) {
  const { id } = params;
  const supabase = getSupabaseAdmin();
  await supabase.from('properties').delete().eq('id', id);
  return NextResponse.json({ success: true });
}
