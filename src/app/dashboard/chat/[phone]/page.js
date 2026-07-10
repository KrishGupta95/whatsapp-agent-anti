'use client';

import { useState, useEffect, useRef } from 'react';
import { Bot, UserRound, Send, ArrowLeft, ToggleLeft, ToggleRight } from 'lucide-react';
import Link from 'next/link';

export default function ChatPage({ params }) {
  const { phone } = params;
  const [chat, setChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [reply, setReply] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    loadChat();
    const interval = setInterval(loadChat, 5000);
    return () => clearInterval(interval);
  }, [phone]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  async function loadChat() {
    const res = await fetch(`/api/chats/${phone}`);
    if (res.ok) {
      const data = await res.json();
      setChat(data.chat);
      setMessages(data.messages);
    }
    setLoading(false);
  }

  async function sendReply(e) {
    e.preventDefault();
    if (!reply.trim()) return;
    setSending(true);
    await fetch(`/api/chats/${phone}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: reply }),
    });
    setReply('');
    setSending(false);
    loadChat();
  }

  async function toggleMode() {
    const newMode = chat.mode === 'ai' ? 'human' : 'ai';
    await fetch(`/api/chats/${phone}/mode`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: newMode }),
    });
    loadChat();
  }

  if (loading) return <div className="empty-state"><p>Loading conversation...</p></div>;
  if (!chat) return <div className="empty-state"><p>Conversation not found</p></div>;

  return (
    <div className="animate-in">
      <div className="mb-4">
        <Link href="/dashboard/chats" className="btn btn-ghost btn-sm" style={{ marginBottom: '12px', display: 'inline-flex' }}>
          <ArrowLeft size={14} /> Back to Conversations
        </Link>
      </div>

      <div className="chat-container">
        <div className="chat-header">
          <div>
            <div className="flex items-center gap-3">
              <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '18px', fontWeight: '600' }}>
                {chat.client_name || chat.phone}
              </h2>
              {chat.mode === 'human'
                ? <span className="badge badge-warning"><UserRound size={12} /> Human Mode</span>
                : <span className="badge badge-success"><Bot size={12} /> AI Mode</span>
              }
              <span className={`badge ${chat.status === 'Escalated' ? 'badge-danger' : 'badge-info'}`}>{chat.status}</span>
            </div>
            <p className="text-xs text-muted" style={{ marginTop: '4px' }}>
              {chat.phone} · {chat.language?.toUpperCase() || 'EN'}
              {chat.budget ? ` · ₹${Number(chat.budget).toLocaleString('en-IN')}` : ''}
              {chat.preferred_area ? ` · ${chat.preferred_area}` : ''}
              {chat.preferred_bhk ? ` · ${chat.preferred_bhk}` : ''}
            </p>
          </div>
          <button onClick={toggleMode} className={`btn btn-sm ${chat.mode === 'human' ? 'btn-primary' : 'btn-secondary'}`}>
            {chat.mode === 'human' ? <><Bot size={14} /> Return to AI</> : <><UserRound size={14} /> Take Over</>}
          </button>
        </div>

        <div className="chat-messages">
          {messages.map((msg, i) => (
            <div key={i} className={`message message-${msg.role}`}>
              <div className="message-role">
                {msg.role === 'client' ? 'Client' : msg.role === 'admin' ? 'Admin' : 'AI Assistant'}
              </div>
              <div style={{ whiteSpace: 'pre-wrap' }}>{msg.content}</div>
              <div className="message-meta">
                {new Date(msg.created_at).toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={sendReply} className="chat-input-bar">
          <input
            type="text"
            className="form-input"
            placeholder={chat.mode === 'human' ? 'Type your reply as admin...' : 'Switch to human mode to reply manually'}
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            disabled={chat.mode !== 'human'}
          />
          <button type="submit" className="btn btn-primary" disabled={sending || chat.mode !== 'human'}>
            <Send size={16} />
          </button>
        </form>
      </div>
    </div>
  );
}
