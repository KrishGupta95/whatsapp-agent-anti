'use client';

import { useState, useEffect } from 'react';
import { CalendarDays, Check, X, RefreshCw } from 'lucide-react';

export default function MeetingsPage() {
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadMeetings(); }, []);

  async function loadMeetings() {
    const res = await fetch('/api/meetings');
    if (res.ok) setMeetings(await res.json());
    setLoading(false);
  }

  async function updateStatus(id, status) {
    await fetch(`/api/meetings/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    loadMeetings();
  }

  const statusConfig = {
    confirmed: 'badge-success',
    pending: 'badge-warning',
    completed: 'badge-info',
    cancelled: 'badge-danger',
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <h1>Meetings</h1>
        <p>Scheduled site visits and appointments</p>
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
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {meetings.map(m => (
              <tr key={m.id}>
                <td style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{m.client_name}</td>
                <td className="text-mono text-sm">{m.client_phone}</td>
                <td>{m.meeting_date}</td>
                <td>{m.meeting_time}</td>
                <td><span className={`badge ${statusConfig[m.status]}`}>{m.status}</span></td>
                <td>
                  <div className="flex gap-2">
                    {m.status === 'confirmed' && (
                      <>
                        <button className="btn btn-sm btn-primary" onClick={() => updateStatus(m.id, 'completed')}>
                          <Check size={13} /> Done
                        </button>
                        <button className="btn btn-sm btn-danger" onClick={() => updateStatus(m.id, 'cancelled')}>
                          <X size={13} /> Cancel
                        </button>
                      </>
                    )}
                    {m.status === 'pending' && (
                      <button className="btn btn-sm btn-primary" onClick={() => updateStatus(m.id, 'confirmed')}>
                        <Check size={13} /> Confirm
                      </button>
                    )}
                    {m.status === 'cancelled' && (
                      <button className="btn btn-sm btn-secondary" onClick={() => updateStatus(m.id, 'confirmed')}>
                        <RefreshCw size={13} /> Re-confirm
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {meetings.length === 0 && !loading && (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">
                    <CalendarDays className="empty-state-icon" />
                    <p>No meetings scheduled yet.</p>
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
