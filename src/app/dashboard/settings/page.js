'use client';

import { useState, useEffect } from 'react';
import { Save, Bot, Clock, Settings as SettingsIcon, CheckCircle } from 'lucide-react';

export default function SettingsPage() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => { loadSettings(); }, []);

  async function loadSettings() {
    const res = await fetch('/api/settings');
    if (res.ok) {
      const data = await res.json();
      const map = {};
      data.forEach(s => { map[s.key] = s.value; });
      setSettings(map);
    }
    setLoading(false);
  }

  function handleChange(key, value) {
    setSettings(prev => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  async function handleSave() {
    setSaving(true);
    await fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settings),
    });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  if (loading) return <div className="empty-state"><p>Loading settings...</p></div>;

  return (
    <div className="animate-in">
      <div className="flex items-center justify-between mb-8">
        <div className="page-header" style={{ marginBottom: 0 }}>
          <h1>Settings</h1>
          <p>AI behavior, business hours, and system configuration</p>
        </div>
        <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : saved ? <><CheckCircle size={16} /> Saved</> : <><Save size={16} /> Save Changes</>}
        </button>
      </div>

      <div className="card mb-6">
        <div className="card-header">
          <div className="card-title">
            <Bot className="card-title-icon" size={18} />
            System Prompt
          </div>
        </div>
        <p className="text-sm text-muted mb-4">
          Controls AI personality and behavior rules. Modify with caution — the safety rules (never guess, escalation) should stay intact.
        </p>
        <textarea
          className="form-textarea"
          style={{ minHeight: '300px', fontFamily: 'var(--font-mono)', fontSize: '13px' }}
          value={settings.system_prompt || ''}
          onChange={e => handleChange('system_prompt', e.target.value)}
        />
      </div>

      <div className="card mb-6">
        <div className="card-header">
          <div className="card-title">
            <Clock className="card-title-icon" size={18} />
            Business Hours
          </div>
        </div>
        <p className="text-sm text-muted mb-4">
          Used for meeting booking — no site visits outside these hours.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', maxWidth: '400px' }}>
          <div className="form-group">
            <label>Start Time</label>
            <input className="form-input" type="time" value={settings.business_hours_start || '10:00'} onChange={e => handleChange('business_hours_start', e.target.value)} />
          </div>
          <div className="form-group">
            <label>End Time</label>
            <input className="form-input" type="time" value={settings.business_hours_end || '19:00'} onChange={e => handleChange('business_hours_end', e.target.value)} />
          </div>
        </div>
        <div className="form-group">
          <label>Working Days</label>
          <div className="flex gap-2" style={{ flexWrap: 'wrap' }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => {
              const days = (settings.working_days || 'Mon,Tue,Wed,Thu,Fri,Sat').split(',');
              const active = days.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => {
                    const newDays = active ? days.filter(d => d !== day) : [...days, day];
                    handleChange('working_days', newDays.join(','));
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="card mb-6">
        <div className="card-header">
          <div className="card-title">
            <SettingsIcon className="card-title-icon" size={18} />
            Default Chat Mode
          </div>
        </div>
        <div className="form-group">
          <label>New conversations start in</label>
          <select
            className="form-select"
            style={{ maxWidth: '200px' }}
            value={settings.default_chat_mode || 'ai'}
            onChange={e => handleChange('default_chat_mode', e.target.value)}
          >
            <option value="ai">AI Mode</option>
            <option value="human">Human Mode</option>
          </select>
        </div>
      </div>
    </div>
  );
}
