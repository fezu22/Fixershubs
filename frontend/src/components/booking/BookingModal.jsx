// src/components/booking/BookingModal.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { bookingsAPI, categoriesAPI, aiAPI } from '@/services/api';
import { Modal, Btn, Input, Textarea, Select, Avatar, toast } from '@/components/ui';

export default function BookingModal({ worker, onClose }) {
  const { isLoggedIn } = useAuth();
  const nav = useNavigate();
  const [step,     setStep]     = useState(0);
  const [loading,  setLoading]  = useState(false);
  const [cats,     setCats]     = useState([]);
  const [estimate, setEstimate] = useState(null);
  const [form,     setForm]     = useState({
    description:'', category_id:'', hours:'1',
    scheduled_at: new Date(Date.now()+86400000).toISOString().slice(0,16),
    address:'',
  });
  const set = (k,v) => setForm(f=>({...f,[k]:v}));

  useEffect(() => { categoriesAPI.list().then(setCats).catch(()=>{}); }, []);
  useEffect(() => {
    if (form.category_id) {
      aiAPI.priceEstimate({ category_id:form.category_id, estimated_hours:form.hours })
        .then(setEstimate).catch(()=>{});
    }
  }, [form.category_id, form.hours]);

  const price = parseFloat(worker.hourly_rate||0) * parseFloat(form.hours||1);

  const handleBook = async () => {
    if (!isLoggedIn) { onClose(); nav('/login'); return; }
    if (!form.category_id || !form.description) { toast.error('Required','Please fill in service details'); return; }
    setLoading(true);
    try {
      const booking = await bookingsAPI.create({
        worker_id:       worker.id,
        category_id:     form.category_id,
        description:     form.description,
        estimated_hours: parseFloat(form.hours),
        quoted_price:    price,
        scheduled_at:    form.scheduled_at,
        address:         form.address,
      });
      toast.success('Booking created! 🎉', 'Payment held in escrow until job is done.');
      onClose();
      nav(`/bookings/${booking.id}`);
    } catch (err) {
      toast.error('Booking failed', err?.response?.data?.message || 'Please try again');
    } finally { setLoading(false); }
  };

  return (
    <Modal open onClose={onClose} title={step===0?`Book ${worker.full_name?.split(' ')[0]}`:`Confirm booking`} size="md">
      {step === 0 ? (
        <div className="space-y-4">
          {/* Provider info */}
          <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--bg)]">
            <Avatar name={worker.full_name} size={44}/>
            <div>
              <div className="font-semibold text-[var(--ink)]">{worker.full_name}</div>
              <div className="text-sm text-[var(--ink2)]">{worker.categories?.[0] || 'Service'} · {worker.city}</div>
            </div>
            <div className="ml-auto text-right">
              <div className="font-display text-xl font-bold text-[var(--ink)]">${worker.hourly_rate}</div>
              <div className="text-xs text-[var(--ink3)]">per hour</div>
            </div>
          </div>

          {/* Service */}
          <Select label="Service Category *" value={form.category_id} onChange={e => set('category_id',e.target.value)}>
            <option value="">Select a service</option>
            {cats.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.name}</option>)}
          </Select>

          <Textarea label="Describe what you need *" rows={3}
            placeholder="Please describe the issue in detail. Include any relevant photos in the chat after booking."
            value={form.description} onChange={e => set('description',e.target.value)}/>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="fh-label">Estimated hours</label>
              <div className="flex gap-1.5">
                {['1','2','3','4','6'].map(h => (
                  <button key={h} onClick={() => set('hours',h)}
                    className={`flex-1 py-2 rounded-lg text-xs font-semibold border transition-all ${form.hours===h ? 'bg-brand-500 text-white border-brand-500' : 'border-[var(--bdr)] text-[var(--ink2)] hover:border-brand-400'}`}>
                    {h}h
                  </button>
                ))}
              </div>
            </div>
            <Input label="Scheduled date & time" type="datetime-local" value={form.scheduled_at} onChange={e => set('scheduled_at',e.target.value)}/>
          </div>

          <Input label="Your address" placeholder="Street, area, city"
            value={form.address} onChange={e => set('address',e.target.value)}/>

          {/* AI estimate */}
          {estimate && (
            <div className="p-3 rounded-xl bg-primary-l border border-brand-200">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-base">🤖</span>
                <span className="text-xs font-semibold text-brand-600">AI Price Estimate</span>
                <span className={`ml-auto badge ${estimate.confidence==='high'?'badge-green':'badge-amber'}`}>{estimate.confidence}</span>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <span className="text-[var(--ink2)]">Range:</span>
                <span className="font-bold text-[var(--ink)]">${estimate.min} – ${estimate.max}</span>
                <span className="text-[var(--ink2)]">Suggested:</span>
                <span className="font-bold text-brand-500">${estimate.suggested}</span>
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-2 border-t border-[var(--bdr)]">
            <div>
              <div className="text-xs text-[var(--ink3)]">Total estimate</div>
              <div className="font-display text-2xl font-bold text-[var(--ink)]">${price.toFixed(2)}</div>
            </div>
            <Btn onClick={() => setStep(1)} disabled={!form.category_id || !form.description}>Review order →</Btn>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {[['Provider', worker.full_name], ['Service',  cats.find(c=>c.id===form.category_id)?.name || ''], ['Description', form.description], ['Hours',`${form.hours}h`], ['Scheduled', new Date(form.scheduled_at).toLocaleString()], ['Total', `$${price.toFixed(2)}`]].map(([k,v]) => (
              <div key={k} className="flex gap-3 text-sm">
                <span className="text-[var(--ink3)] w-24 flex-shrink-0">{k}</span>
                <span className="text-[var(--ink)] font-medium">{v}</span>
              </div>
            ))}
          </div>

          {/* Escrow notice */}
          <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-xl">🔒</span>
            <div>
              <p className="text-sm font-semibold text-emerald-700">Payment held in escrow</p>
              <p className="text-xs text-emerald-600 mt-0.5">${price.toFixed(2)} is released to the provider only after you confirm the job is done. 100% refund guarantee if anything goes wrong.</p>
            </div>
          </div>

          <div className="flex gap-3">
            <Btn variant="ghost" onClick={() => setStep(0)} className="flex-1 justify-center">← Edit</Btn>
            <Btn loading={loading} onClick={handleBook} className="flex-1 justify-center">Confirm &amp; Book</Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}
