// src/components/ai/AISupportChat.jsx
// Powered by Claude (Anthropic API) — guides clients and skill providers

import { useState, useRef, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';

// ── Quick reply suggestions ────────────────────────────
const CLIENT_SUGGESTIONS = [
  'How do I book a service?',
  'Is my payment safe?',
  'How do I cancel a booking?',
  'How does ID verification work?',
  'What if I\'m not satisfied with the work?',
];

const WORKER_SUGGESTIONS = [
  'How do I create a gig?',
  'When do I get paid?',
  'How do I improve my ranking?',
  'How does escrow work?',
  'What fees does FixerHub charge?',
];

const GUEST_SUGGESTIONS = [
  'What is FixerHub?',
  'How does it work?',
  'Is it safe to use?',
  'How much does it cost?',
  'How do I become a skill provider?',
];

// ── System prompt ────────────────────────────────────────
const buildSystemPrompt = (user) => `You are FixerBot, the friendly AI assistant for FixerHub — a marketplace that connects clients with verified skilled workers (called "skill providers").

Your role:
- Help users understand how the platform works
- Guide clients on how to find, book, and pay for services
- Guide skill providers on how to create gigs, manage orders, and get paid
- Solve problems and answer questions clearly
- Be warm, helpful, and concise (keep responses under 3 paragraphs)
- Use simple language — many users may not be tech-savvy

Key platform facts:
- FixerHub charges 8% platform fee (workers keep 92%)
- Payments are held in escrow until the client confirms job completion
- Both clients and providers must verify their government ID
- Workers create "gigs" with Basic/Standard/Premium packages
- Real-time GPS tracking during jobs
- Socket.IO live chat between client and worker per booking
- Bookings go through: Pending → Accepted → In Progress → Completed → Confirmed
- Clients can dispute if something goes wrong

${user ? `Current user: ${user.full_name} (${user.role})${user.is_id_verified ? ', ID verified' : ', ID NOT verified yet'}` : 'User is not logged in yet.'}

Always be positive about FixerHub. If you don't know something specific, say "I'll connect you with our support team" and suggest emailing support@fixerhub.com.

Format responses with short paragraphs. Use bullet points only when listing steps. Don't use markdown headers.`;

// ── Message component ────────────────────────────────────
function Message({ msg }) {
  const isBot = msg.role === 'assistant';
  return (
    <div className={`flex gap-2.5 ${isBot ? '' : 'flex-row-reverse'}`}>
      {isBot && (
        <div className="w-7 h-7 rounded-full bg-brand-500 flex items-center justify-center flex-shrink-0 mt-0.5">
          <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2a2 2 0 012 2v1a7 7 0 017 7v1h1a1 1 0 010 2h-1v1a7 7 0 01-7 7H8a7 7 0 01-7-7v-1H0a1 1 0 010-2h1v-1a7 7 0 017-7V4a2 2 0 012-2h2zm0 2h-2v1.07A7.003 7.003 0 005 12v6a5 5 0 005 5h4a5 5 0 005-5v-6a7.003 7.003 0 00-5-6.93V4zm-1 8a1 1 0 112 0 1 1 0 01-2 0zm4 0a1 1 0 112 0 1 1 0 01-2 0z"/>
          </svg>
        </div>
      )}
      <div className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
        isBot
          ? 'bg-[var(--bg)] text-[var(--ink)] border border-[var(--bdr)] rounded-tl-sm'
          : 'bg-brand-500 text-white rounded-tr-sm'
      }`}>
        {msg.content === '…' ? (
          <span className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink3)] animate-bounce" style={{animationDelay:'0ms'}}/>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink3)] animate-bounce" style={{animationDelay:'150ms'}}/>
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--ink3)] animate-bounce" style={{animationDelay:'300ms'}}/>
          </span>
        ) : (
          <span style={{whiteSpace:'pre-wrap'}}>{msg.content}</span>
        )}
      </div>
    </div>
  );
}

// ── Main widget ──────────────────────────────────────────
export default function AISupportChat() {
  const { user, isWorker } = useAuth();
  const [open,     setOpen]     = useState(false);
  const [messages, setMessages] = useState([]);
  const [input,    setInput]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [hasNew,   setHasNew]   = useState(false);
  const messagesRef = useRef(null);
  const inputRef    = useRef(null);

  const suggestions = user
    ? (isWorker ? WORKER_SUGGESTIONS : CLIENT_SUGGESTIONS)
    : GUEST_SUGGESTIONS;

  // Initial greeting
  useEffect(() => {
    const greeting = user
      ? `Hi ${user.full_name?.split(' ')[0]}! 👋 I'm FixerBot, your AI assistant. ${
          isWorker
            ? 'I can help you manage your gigs, understand earnings, and get more orders.'
            : 'I can help you find services, manage bookings, and answer any questions.'
        } What can I help you with today?`
      : "Hi there! 👋 I'm FixerBot, FixerHub's AI assistant. I can help you find services, understand how the platform works, and answer any questions. What would you like to know?";

    setMessages([{ role: 'assistant', content: greeting, id: 0 }]);
  }, [user, isWorker]);

  // Auto scroll
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTop = messagesRef.current.scrollHeight;
    }
  }, [messages]);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
      setHasNew(false);
    }
  }, [open]);

  const sendMessage = useCallback(async (text) => {
    const content = (text || input).trim();
    if (!content || loading) return;

    setInput('');
    const userMsg = { role: 'user', content, id: Date.now() };
    setMessages(prev => [...prev, userMsg]);

    // Show typing indicator
    const typingId = Date.now() + 1;
    setMessages(prev => [...prev, { role: 'assistant', content: '…', id: typingId }]);
    setLoading(true);

    try {
      // Build conversation history for the API
      const history = messages
        .filter(m => m.content !== '…')
        .map(m => ({ role: m.role, content: m.content }));

      history.push({ role: 'user', content });

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 1000,
          system: buildSystemPrompt(user),
          messages: history,
        }),
      });

      const data = await response.json();
      const reply = data.content?.[0]?.text || "I'm sorry, I couldn't process that. Please try again or email support@fixerhub.com.";

      setMessages(prev => prev.map(m => m.id === typingId ? { ...m, content: reply } : m));

      if (!open) setHasNew(true);
    } catch {
      setMessages(prev => prev.map(m =>
        m.id === typingId
          ? { ...m, content: "I'm having trouble connecting right now. Please try again in a moment or email support@fixerhub.com." }
          : m
      ));
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, user, open]);

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  return (
    <>
      {/* ── Chat window ─────────────────────────────── */}
      {open && (
        <div
          className="fixed bottom-24 right-4 sm:right-6 z-50 w-[340px] sm:w-[380px] flex flex-col rounded-2xl overflow-hidden shadow-hero"
          style={{ height: 520, background: 'var(--card)', border: '1px solid var(--bdr)', animation: 'scaleIn .2s ease both', transformOrigin: 'bottom right' }}>

          {/* Header */}
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--bdr)]" style={{ background: 'linear-gradient(135deg, #1e1b4b, #312e81)' }}>
            <div className="w-9 h-9 rounded-full bg-brand-500 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-white" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2a2 2 0 012 2v1a7 7 0 017 7v1h1a1 1 0 010 2h-1v1a7 7 0 01-7 7H8a7 7 0 01-7-7v-1H0a1 1 0 010-2h1v-1a7 7 0 017-7V4a2 2 0 012-2h2zm-1 8a1 1 0 112 0 1 1 0 01-2 0zm4 0a1 1 0 112 0 1 1 0 01-2 0z"/>
              </svg>
            </div>
            <div className="flex-1">
              <div className="text-sm font-semibold text-white">FixerBot</div>
              <div className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" style={{ animation: 'pulseDot 2s infinite' }}/>
                <span className="text-[10px] text-white/60">AI-powered support · Always online</span>
              </div>
            </div>
            <button onClick={() => setOpen(false)} className="text-white/60 hover:text-white transition-colors p-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
              </svg>
            </button>
          </div>

          {/* Messages */}
          <div ref={messagesRef} className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-hide">
            {messages.map(msg => <Message key={msg.id} msg={msg}/>)}
          </div>

          {/* Quick suggestions */}
          {messages.length <= 1 && (
            <div className="px-3 pb-2">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-2 px-1">Quick questions</div>
              <div className="flex flex-wrap gap-1.5">
                {suggestions.slice(0, 4).map(s => (
                  <button key={s} onClick={() => sendMessage(s)} disabled={loading}
                    className="text-[11px] px-2.5 py-1.5 rounded-full border border-[var(--bdr)] text-[var(--ink2)] hover:border-brand-400 hover:text-brand-500 transition-all whitespace-nowrap">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <div className="px-3 pb-3">
            <div className="flex items-end gap-2 p-2 rounded-xl border border-[var(--bdr)] bg-[var(--bg)]">
              <textarea
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Ask anything about FixerHub…"
                className="flex-1 bg-transparent text-sm text-[var(--ink)] placeholder:text-[var(--ink3)] focus:outline-none resize-none leading-relaxed max-h-24"
                rows={1}
                style={{ minHeight: 20 }}
              />
              <button
                onClick={() => sendMessage()}
                disabled={!input.trim() || loading}
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-all disabled:opacity-40"
                style={{ background: input.trim() && !loading ? 'var(--primary)' : 'var(--bdr)' }}>
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"/>
                </svg>
              </button>
            </div>
            <div className="text-[9px] text-[var(--ink3)] text-center mt-1.5">Powered by Claude AI · Press Enter to send</div>
          </div>
        </div>
      )}

      {/* ── Floating button ──────────────────────────── */}
      <button
        onClick={() => setOpen(o => !o)}
        className="fixed bottom-5 right-4 sm:right-6 z-50 w-14 h-14 rounded-full flex items-center justify-center shadow-hero transition-all duration-200 hover:scale-110 active:scale-95"
        style={{ background: open ? '#1e1b4b' : 'var(--primary)' }}
        title="AI Support">
        {/* Unread dot */}
        {hasNew && !open && (
          <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-[9px] text-white font-bold">1</span>
        )}
        <div style={{ transition: 'all .2s ease', transform: open ? 'rotate(180deg)' : 'none' }}>
          {open ? (
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7"/>
            </svg>
          ) : (
            <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 12H6v-2h12v2zm0-3H6V9h12v2zm0-3H6V6h12v2z"/>
            </svg>
          )}
        </div>
      </button>
    </>
  );
}
