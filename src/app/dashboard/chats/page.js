import { getSupabaseAdmin } from '@/lib/supabase';
import Link from 'next/link';
import { MessageSquare, Download, ArrowUpRight, Clock, Bot, UserRound } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ChatsPage() {
  const supabase = getSupabaseAdmin();

  const { data: chats } = await supabase
    .from('chats')
    .select('*')
    .order('last_message_at', { ascending: false });

  const statusConfig = {
    'New': 'badge-info',
    'AI Active': 'badge-success',
    'Escalated': 'badge-danger',
    'Budget/Area Captured': 'badge-primary',
    'No Inventory Match': 'badge-warning',
    'Idle 24h+': 'badge-neutral',
  };

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-8">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h1>Conversations</h1>
          <p>All WhatsApp client interactions</p>
        </div>
        <a href="/api/export/leads" className="btn btn-secondary">
          <Download size={16} /> Export CSV
        </a>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Phone</th>
              <th>Name</th>
              <th>Status</th>
              <th>Mode</th>
              <th>Language</th>
              <th>Budget</th>
              <th>Area</th>
              <th>BHK</th>
              <th>Last Active</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {(chats || []).map(chat => (
              <tr key={chat.id}>
                <td className="text-mono text-sm">{chat.phone}</td>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{chat.client_name || '—'}</td>
                <td><span className={`badge ${statusConfig[chat.status] || 'badge-info'}`}>{chat.status}</span></td>
                <td>
                  {chat.mode === 'human'
                    ? <span className="badge badge-warning"><UserRound size={12} /> Human</span>
                    : <span className="badge badge-success"><Bot size={12} /> AI</span>
                  }
                </td>
                <td className="text-sm">{chat.language?.toUpperCase() || '—'}</td>
                <td>{chat.budget ? `₹${Number(chat.budget).toLocaleString('en-IN')}` : '—'}</td>
                <td>{chat.preferred_area || '—'}</td>
                <td>{chat.preferred_bhk || '—'}</td>
                <td className="text-xs text-muted">
                  <span className="flex items-center gap-1">
                    <Clock size={12} />
                    {chat.last_message_at ? new Date(chat.last_message_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}
                  </span>
                </td>
                <td>
                  <Link href={`/dashboard/chat/${chat.phone}`} className="btn btn-ghost btn-sm">
                    Open <ArrowUpRight size={13} />
                  </Link>
                </td>
              </tr>
            ))}
            {(!chats || chats.length === 0) && (
              <tr>
                <td colSpan={10}>
                  <div className="empty-state">
                    <MessageSquare className="empty-state-icon" />
                    <p>No conversations yet.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
