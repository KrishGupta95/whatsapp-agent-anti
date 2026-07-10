import { getSupabaseAdmin } from '@/lib/supabase';
import Link from 'next/link';
import { MessageSquare, AlertTriangle, CalendarDays, PackageX, ArrowUpRight, Clock, Bot, UserRound, Phone } from 'lucide-react';

export const dynamic = 'force-dynamic';

async function getDashboardData() {
  const supabase = getSupabaseAdmin();
  const today = new Date().toISOString().split('T')[0];
  const weekFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [
    { count: totalChats },
    { count: escalatedCount },
    { data: todayChats },
    { data: upcomingMeetings },
    { count: unmetCount },
    { data: recentChats },
  ] = await Promise.all([
    supabase.from('chats').select('*', { count: 'exact', head: true }),
    supabase.from('chats').select('*', { count: 'exact', head: true }).eq('status', 'Escalated'),
    supabase.from('chats').select('id').gte('created_at', today + 'T00:00:00'),
    supabase.from('meetings').select('*, chats(phone, client_name)').gte('meeting_date', today).lte('meeting_date', weekFromNow).in('status', ['confirmed', 'pending']).order('meeting_date').order('meeting_time').limit(5),
    supabase.from('unmet_demand').select('*', { count: 'exact', head: true }).gte('created_at', today + 'T00:00:00'),
    supabase.from('chats').select('id, phone, client_name, status, mode, last_message_at, budget, preferred_area, preferred_bhk').order('last_message_at', { ascending: false }).limit(10),
  ]);

  return {
    totalChats: totalChats || 0,
    escalatedCount: escalatedCount || 0,
    newToday: todayChats?.length || 0,
    upcomingMeetings: upcomingMeetings || [],
    unmetToday: unmetCount || 0,
    recentChats: recentChats || [],
  };
}

function StatusBadge({ status }) {
  const config = {
    'New': { className: 'badge-info', label: 'New' },
    'AI Active': { className: 'badge-success', label: 'AI Active' },
    'Escalated': { className: 'badge-danger', label: 'Escalated' },
    'Budget/Area Captured': { className: 'badge-primary', label: 'Captured' },
    'No Inventory Match': { className: 'badge-warning', label: 'No Match' },
    'Idle 24h+': { className: 'badge-neutral', label: 'Idle 24h+' },
  };
  const c = config[status] || config['New'];
  return <span className={`badge ${c.className}`}>{c.label}</span>;
}

function ModeBadge({ mode }) {
  return mode === 'human'
    ? <span className="badge badge-warning"><UserRound size={12} /> Human</span>
    : <span className="badge badge-success"><Bot size={12} /> AI</span>;
}

export default async function DashboardPage() {
  const data = await getDashboardData();

  return (
    <div className="animate-in">
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
      </div>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card stat-card--info">
          <div className="stat-card-header">
            <div className="stat-card-icon stat-card-icon--info">
              <MessageSquare size={20} />
            </div>
          </div>
          <div className="stat-card-value">{data.newToday}</div>
          <div className="stat-card-label">New Leads Today</div>
        </div>

        <div className="stat-card stat-card--danger">
          <div className="stat-card-header">
            <div className="stat-card-icon stat-card-icon--danger">
              <AlertTriangle size={20} />
            </div>
          </div>
          <div className="stat-card-value">{data.escalatedCount}</div>
          <div className="stat-card-label">Needs Your Attention</div>
        </div>

        <div className="stat-card stat-card--success">
          <div className="stat-card-header">
            <div className="stat-card-icon stat-card-icon--success">
              <CalendarDays size={20} />
            </div>
          </div>
          <div className="stat-card-value">{data.upcomingMeetings.length}</div>
          <div className="stat-card-label">Visits This Week</div>
        </div>

        <div className="stat-card stat-card--warning">
          <div className="stat-card-header">
            <div className="stat-card-icon stat-card-icon--warning">
              <PackageX size={20} />
            </div>
          </div>
          <div className="stat-card-value">{data.unmetToday}</div>
          <div className="stat-card-label">Unmet Demand</div>
        </div>
      </div>

      {/* Upcoming Visits */}
      {data.upcomingMeetings.length > 0 && (
        <div className="card mb-6">
          <div className="card-header">
            <div className="card-title">
              <CalendarDays className="card-title-icon" size={18} />
              Upcoming Visits
            </div>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Phone</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.upcomingMeetings.map(m => (
                  <tr key={m.id}>
                    <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{m.client_name}</td>
                    <td className="text-mono text-sm">{m.client_phone}</td>
                    <td>{m.meeting_date}</td>
                    <td>{m.meeting_time}</td>
                    <td><span className="badge badge-success">{m.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recent Conversations */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <MessageSquare className="card-title-icon" size={18} />
            Recent Conversations
          </div>
          <Link href="/dashboard/chats" className="btn btn-ghost btn-sm">
            View All <ArrowUpRight size={14} />
          </Link>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Phone</th>
                <th>Name</th>
                <th>Status</th>
                <th>Mode</th>
                <th>Budget</th>
                <th>Area</th>
                <th>Last Active</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.recentChats.map(chat => (
                <tr key={chat.id}>
                  <td className="text-mono text-sm">{chat.phone}</td>
                  <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{chat.client_name || '—'}</td>
                  <td><StatusBadge status={chat.status} /></td>
                  <td><ModeBadge mode={chat.mode} /></td>
                  <td>{chat.budget ? `₹${Number(chat.budget).toLocaleString('en-IN')}` : '—'}</td>
                  <td>{chat.preferred_area || '—'}</td>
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
              {data.recentChats.length === 0 && (
                <tr>
                  <td colSpan={8}>
                    <div className="empty-state">
                      <MessageSquare className="empty-state-icon" />
                      <p>No conversations yet. Waiting for the first WhatsApp message.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
