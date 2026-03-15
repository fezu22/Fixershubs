// src/pages/shared/RegisterPage.jsx
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Btn, Input, toast } from '@/components/ui';

export default function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [role, setRole]   = useState(params.get('role') || 'client');
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ full_name:'', email:'', password:'', country:'', city:'' });
  const set = (k,v) => setForm(f => ({...f,[k]:v}));

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!form.full_name || !form.email || !form.password) { toast.error('Required', 'Please fill in all required fields'); return; }
    if (form.password.length < 8) { toast.error('Password too short', 'Minimum 8 characters'); return; }
    setLoading(true);
    try {
      const user = await register({ ...form, role });
      toast.success('Account created! Welcome to FixerHub 🎉');
      nav(user.role === 'worker' ? '/verify' : '/verify');
    } catch (err) {
      toast.error('Registration failed', err?.response?.data?.message || 'Please try again');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen pt-16 flex bg-[var(--bg)]">
      {/* Left */}
      <div className="hidden lg:flex flex-col justify-center px-12 flex-1 relative overflow-hidden" style={{background:'linear-gradient(135deg,#0A0F1E 0%,#1e1b4b 100%)'}}>
        <div className="absolute inset-0 hero-pattern"/>
        <div className="relative z-10 max-w-md">
          <div className="flex items-center gap-2.5 mb-12">
            <div className="w-9 h-9 bg-brand-500 rounded-[10px] flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>
            </div>
            <span className="font-display font-bold text-xl text-white">FixerHub</span>
          </div>
          {role === 'worker' ? (
            <>
              <h1 className="font-display text-4xl font-bold text-white leading-tight mb-4">Start earning on <span style={{color:'#818CF8'}}>your terms.</span></h1>
              <p className="text-white/60 text-base mb-8">Create gigs, set your rates, build your reputation. 50,000+ clients waiting.</p>
              <div className="space-y-3">
                {[['💰','Keep 92% of every job'],['🎯','Create unlimited gigs'],['📊','Track earnings & analytics'],['🌍','Reach clients worldwide']].map(([i,l])=>(
                  <div key={l} className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-base">{i}</div><span className="text-sm text-white/75">{l}</span></div>
                ))}
              </div>
            </>
          ) : (
            <>
              <h1 className="font-display text-4xl font-bold text-white leading-tight mb-4">Get any job done <span style={{color:'#818CF8'}}>instantly.</span></h1>
              <p className="text-white/60 text-base mb-8">Hire verified skill providers in minutes. Escrow-protected payments. Satisfaction guaranteed.</p>
              <div className="space-y-3">
                {[['🔍','Find providers in minutes'],['🔒','Safe escrow payments'],['⭐','Verified reviews only'],['📱','Track jobs in real-time']].map(([i,l])=>(
                  <div key={l} className="flex items-center gap-3"><div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-base">{i}</div><span className="text-sm text-white/75">{l}</span></div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right */}
      <div className="flex-1 flex items-center justify-center p-6 lg:max-w-md lg:px-12">
        <div className="w-full max-w-sm animate-fade-in">
          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Create your account</h2>
            <p className="text-sm text-[var(--ink2)] mt-1">Join FixerHub — it's free</p>
          </div>

          {/* Role toggle */}
          <div className="flex gap-1 p-1 rounded-xl mb-6" style={{background:'var(--bg)',border:'1px solid var(--bdr)'}}>
            {[['client','🔍 I need a service'],['worker','🔧 I\'m a skill provider']].map(([r, label]) => (
              <button key={r} onClick={() => setRole(r)}
                className={`flex-1 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${role===r ? 'bg-[var(--card)] text-brand-500 shadow-card' : 'text-[var(--ink2)] hover:text-[var(--ink)]'}`}>
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleRegister} className="space-y-3">
            <Input label="Full name *" placeholder="Ahmad Karimi" value={form.full_name} onChange={e => set('full_name', e.target.value)}/>
            <Input label="Email address *" type="email" placeholder="you@example.com" value={form.email} onChange={e => set('email', e.target.value)}/>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Country" placeholder="Pakistan" value={form.country} onChange={e => set('country', e.target.value)}/>
              <Input label="City" placeholder="Rawalpindi" value={form.city} onChange={e => set('city', e.target.value)}/>
            </div>
            <Input label="Password *" type="password" placeholder="Min 8 characters" value={form.password} onChange={e => set('password', e.target.value)}
              hint="At least 8 characters"/>

            <Btn type="submit" loading={loading} size="lg" className="w-full justify-center mt-2">
              Create {role === 'worker' ? 'Provider' : 'Client'} Account
            </Btn>
          </form>

          <p className="text-[10px] text-[var(--ink3)] text-center mt-3">ID verification required after signup to activate your account</p>

          <p className="text-center text-sm text-[var(--ink2)] mt-5">
            Already have an account?{' '}
            <Link to="/login" className="text-brand-500 font-semibold hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
