import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(request) {
  const supabase = getSupabaseAdmin();
  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const from = searchParams.get('from');
  const to = searchParams.get('to');

  let query = supabase
    .from('chats')
    .select('phone, client_name, budget, preferred_area, preferred_bhk, status, mode, language, created_at, last_message_at');

  if (status) query = query.eq('status', status);
  if (from) query = query.gte('created_at', from);
  if (to) query = query.lte('created_at', to);

  const { data: chats } = await query.order('created_at', { ascending: false });

  if (!chats || chats.length === 0) {
    return new NextResponse('No data to export', { status: 404 });
  }

  // Build CSV
  const headers = ['Phone', 'Name', 'Budget', 'Area', 'BHK', 'Status', 'Mode', 'Language', 'First Contact', 'Last Message'];
  const rows = chats.map(c => [
    c.phone,
    c.client_name || '',
    c.budget || '',
    c.preferred_area || '',
    c.preferred_bhk || '',
    c.status,
    c.mode,
    c.language || '',
    c.created_at,
    c.last_message_at,
  ]);

  const csv = [headers, ...rows].map(row =>
    row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')
  ).join('\n');

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': `attachment; filename="leads_${new Date().toISOString().split('T')[0]}.csv"`,
    },
  });
}
