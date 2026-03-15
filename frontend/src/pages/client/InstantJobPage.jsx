// src/pages/client/InstantJobPage.jsx
import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Btn, Input, Textarea, Select, Avatar, toast } from '@/components/ui';
import ClientLayout from './ClientLayout';

const URGENCY_OPTIONS = [
  { v:'now',       l:'Right now',   desc:'Workers notified immediately',        color:'#EF4444' },
  { v:'today',     l:'Today',       desc:'Within the next few hours',            color:'#F59E0B' },
  { v:'this_week', l:'This week',   desc:'Flexible timing this week',            color:'#10B981' },
];

export default function InstantJobPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [step,      setStep]      = useState(0);
  const [loading,   setLoading]   = useState(false);
  const [posted,    setPosted]    = useState(null);
  const [responses, setResponses] = useState([]);
  const [location,  setLocation]  = useState(null);
  const [cats,      setCats]      = useState([]);
  const [form, setForm] = useState({
    title:'', description:'', category_id:'', urgency:'today',
    budget_min:'', budget_max:'', address:'',
  });
  const set = (k,v) => setForm(f => ({...f,[k]:v}));
  const wsRef = useRef(null);

  // Load categories
  useEffect(() => {
    fetch('/api/categories').then(r=>r.json()).then(d => setCats(d.data||[])).catch(()=>{});
  }, []);

  // Get user's GPS location
  const getLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => toast.warn('Location unavailable', 'Job will be posted without location')
    );
  };

  // Listen for real-time responses via Socket.IO
  useEffect(() => {
    if (!posted) return;
    const { getSocket } = require('@/services/socket');
    const socket = getSocket();
    if (socket) {
      socket.on('instant_job_response', (data) => {
        if (data.job_id === posted._id) {
          setResponses(prev => [...prev, data]);
          toast.info('New response!', `${data.worker_name} responded`);
        }
      });
    }
    return () => { socket?.off('instant_job_response'); };
  }, [posted]);

  const submit = async () => {
    if (!form.category_id || !form.title) {
      toast.error('Required', 'Please fill in title and category');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/instant-jobs', {
        method:  'POST',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${localStorage.getItem('fh_token')}` },
        body:    JSON.stringify({ ...form, ...(location || {}), latitude: location?.lat, longitude: location?.lng }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setPosted(data.data);
      setStep(2);
      toast.success('Job posted!', `${data.data.workers_notified} workers notified`);
    } catch (err) {
      toast.error('Post failed', err.message);
    } finally { setLoading(false); }
  };

  const assignWorker = async (workerId) => {
    try {
      await fetch(`/api/instant-jobs/${posted._id}/assign`, {
        method:  'PATCH',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${localStorage.getItem('fh_token')}` },
        body:    JSON.stringify({ worker_id: workerId }),
      });
      toast.success('Worker assigned!', 'Check your bookings for details.');
      nav('/my-bookings');
    } catch {
      toast.error('Failed to assign worker');
    }
  };

  return (
    <ClientLayout active="instant">
      <div className="max-w-2xl">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">⚡</span>
            <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Post Instant Job</h1>
          </div>
          <p className="text-sm text-[var(--ink2)]">Urgent? Post now and nearby workers will respond in minutes.</p>
        </div>

        {/* Progress */}
        <div className="flex gap-2 mb-8">
          {['Job details','Location & budget','Waiting for responses'].map((l, i) => (
            <div key={i} className="flex items-center gap-2 flex-1">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold transition-all ${i <= step ? 'bg-brand-500 text-white' : 'bg-[var(--bdr)] text-[var(--ink3)]'}`}>
                {i < step ? '✓' : i + 1}
              </div>
              <span className={`text-xs font-medium hidden sm:block ${i === step ? 'text-brand-500' : 'text-[var(--ink3)]'}`}>{l}</span>
              {i < 2 && <div className="flex-1 h-px bg-[var(--bdr)]"/>}
            </div>
          ))}
        </div>

        {/* Step 0: Job details */}
        {step === 0 && (
          <div className="fh-card p-6 space-y-4 animate-fade-in">
            <Input label="Job title *" placeholder="e.g. Urgent AC repair needed" value={form.title} onChange={e => set('title',e.target.value)}/>
            <Select label="Category *" value={form.category_id} onChange={e => set('category_id',e.target.value)}>
              <option value="">Select a service</option>
              {cats.map(c => <option key={c.id||c._id} value={c.id||c._id}>{c.emoji} {c.name}</option>)}
            </Select>
            <Textarea label="Description" rows={3} placeholder="Describe the problem in detail…" value={form.description} onChange={e => set('description',e.target.value)}/>

            {/* Urgency */}
            <div>
              <label className="fh-label">How urgent?</label>
              <div className="grid grid-cols-3 gap-2">
                {URGENCY_OPTIONS.map(opt => (
                  <button key={opt.v} onClick={() => set('urgency', opt.v)}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${form.urgency===opt.v ? 'border-brand-500 bg-primary-l' : 'border-[var(--bdr)]'}`}>
                    <div className="w-2.5 h-2.5 rounded-full mb-1" style={{ background:opt.color }}/>
                    <div className="text-xs font-semibold text-[var(--ink)]">{opt.l}</div>
                    <div className="text-[10px] text-[var(--ink3)]">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <Btn onClick={() => { if (form.category_id && form.title) setStep(1); else toast.error('Required','Fill title and category'); }}
              className="w-full justify-center">
              Next: Location →
            </Btn>
          </div>
        )}

        {/* Step 1: Location & budget */}
        {step === 1 && (
          <div className="fh-card p-6 space-y-4 animate-fade-in">
            <div>
              <label className="fh-label">Your location</label>
              <div className="flex gap-2">
                <Input placeholder="Type your address" value={form.address} onChange={e => set('address',e.target.value)} className="flex-1"/>
                <Btn variant="outline" size="sm" onClick={getLocation}>📍 Use GPS</Btn>
              </div>
              {location && (
                <div className="mt-2 flex items-center gap-2 text-xs text-emerald-600">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full"/>
                  GPS location captured
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input label="Min budget ($)" type="number" placeholder="e.g. 20" value={form.budget_min} onChange={e => set('budget_min',e.target.value)}/>
              <Input label="Max budget ($)" type="number" placeholder="e.g. 100" value={form.budget_max} onChange={e => set('budget_max',e.target.value)}/>
            </div>

            {/* Escrow notice */}
            <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <span className="text-xl">🔒</span>
              <div>
                <p className="text-sm font-semibold text-emerald-700">Payment protected by escrow</p>
                <p className="text-xs text-emerald-600 mt-0.5">You only pay once you confirm a worker and are satisfied with the job.</p>
              </div>
            </div>

            <div className="flex gap-3">
              <Btn variant="ghost" onClick={() => setStep(0)} className="flex-1 justify-center">← Back</Btn>
              <Btn onClick={submit} loading={loading} className="flex-2 flex-1 justify-center">⚡ Post Instant Job</Btn>
            </div>
          </div>
        )}

        {/* Step 2: Waiting for responses */}
        {step === 2 && posted && (
          <div className="space-y-4 animate-fade-in">
            <div className="fh-card p-5 text-center">
              <div className="text-4xl mb-3" style={{ animation:'pulseDot 1.5s infinite' }}>⚡</div>
              <h2 className="font-display text-xl font-bold text-[var(--ink)]">Job is live!</h2>
              <p className="text-sm text-[var(--ink2)] mt-1">
                {posted.workers_notified} workers notified · Expires in {posted.urgency === 'now' ? '2 hours' : '1 day'}
              </p>
            </div>

            {responses.length === 0 ? (
              <div className="fh-card p-8 text-center">
                <div className="flex justify-center gap-1.5 mb-4">
                  {[0,150,300].map(d => <div key={d} className="w-2.5 h-2.5 bg-brand-400 rounded-full animate-bounce" style={{ animationDelay:`${d}ms` }}/>)}
                </div>
                <div className="text-sm text-[var(--ink2)]">Waiting for worker responses…</div>
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="font-semibold text-[var(--ink)]">{responses.length} response{responses.length > 1 ? 's' : ''}</h3>
                {responses.map((r, i) => (
                  <div key={i} className="fh-card p-4 animate-fade-in">
                    <div className="flex items-center gap-3 mb-3">
                      <Avatar name={r.worker_name} size={40}/>
                      <div className="flex-1">
                        <div className="font-semibold text-sm text-[var(--ink)]">{r.worker_name}</div>
                        <div className="text-xs text-amber-500">★ {Number(r.worker_rating||0).toFixed(1)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-display text-lg font-bold text-[var(--ink)]">${r.price}</div>
                        <div className="text-xs text-[var(--ink3)]">ETA: {r.eta_mins} min</div>
                      </div>
                    </div>
                    {r.message && <p className="text-sm text-[var(--ink2)] mb-3 italic">"{r.message}"</p>}
                    <Btn onClick={() => assignWorker(r.worker_id)} className="w-full justify-center">
                      Hire {r.worker_name?.split(' ')[0]}
                    </Btn>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </ClientLayout>
  );
}
