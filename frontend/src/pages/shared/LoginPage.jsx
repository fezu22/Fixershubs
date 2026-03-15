// src/pages/shared/LoginPage.jsx
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Btn, Input, toast } from '@/components/ui';

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const nav = useNavigate();
  const [email,    setEmail]    = useState('');
  const [password, setPassword] = useState('');
  const [loading,  setLoading]  = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) { toast.error('Required', 'Please enter email and password'); return; }
    setLoading(true);
    try {
      const user = await login(email.trim().toLowerCase(), password);
      toast.success(`Welcome back, ${user.full_name?.split(' ')[0]}!`);
      nav(user.role === 'worker' ? '/dashboard' : '/my-dashboard');
    } catch (err) {
      toast.error('Login failed', err?.response?.data?.message || 'Invalid email or password');
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen pt-16 flex bg-[var(--bg)]">
      {/* Left panel */}
      <div className="hidden lg:flex flex-col justify-center px-12 flex-1 relative overflow-hidden" style={{background:'linear-gradient(135deg,#0A0F1E 0%,#1e1b4b 100%)'}}>
        <div className="absolute inset-0 hero-pattern"/>
        <div className="relative z-10 max-w-md">
          <div className="flex items-center gap-2.5 mb-12">
            <div className="w-9 h-9 bg-brand-500 rounded-[10px] flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" viewBox="0 0 24 24"><path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/></svg>
            </div>
            <span className="font-display font-bold text-xl text-white">FixerHub</span>
          </div>
          <h1 className="font-display text-4xl font-bold text-white leading-tight mb-4">
            Your skills.<br/><span style={{color:'#818CF8'}}>Your marketplace.</span>
          </h1>
          <p className="text-white/60 text-base mb-10 leading-relaxed">Connect with thousands of clients or find the skilled worker you need — all in one place.</p>
          <div className="space-y-4">
            {[['🆔','ID-verified providers'],['🔒','Escrow-protected payments'],['⭐','Verified reviews only'],['📍','Live GPS job tracking']].map(([i,l])=>(
              <div key={l} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 flex items-center justify-center text-base flex-shrink-0">{i}</div>
                <span className="text-sm text-white/75">{l}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div className="flex-1 flex items-center justify-center p-6 lg:max-w-md lg:px-12">
        <div className="w-full max-w-sm animate-fade-in">
          <div className="mb-8">
            <h2 className="font-display text-2xl font-bold text-[var(--ink)]">Welcome back</h2>
            <p className="text-sm text-[var(--ink2)] mt-1">Sign in to your account</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <Input label="Email address" type="email" placeholder="you@example.com"
              value={email} onChange={e => setEmail(e.target.value)} autoFocus/>
            <Input label="Password" type="password" placeholder="Your password"
              value={password} onChange={e => setPassword(e.target.value)}/>

            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs text-brand-500 hover:underline">Forgot password?</Link>
            </div>

            <Btn type="submit" loading={loading} size="lg" className="w-full justify-center">Sign In</Btn>
          </form>

          <div className="mt-4">
            <button
              type="button"
              onClick={async () => {
                try {
                  setLoading(true);
                  const user = await loginWithGoogle();
                  toast.success(`Welcome, ${user.full_name?.split(' ')[0]}!`);
                  // Redirect based on role, same as normal login
                  if (user.role === 'worker') {
                    nav('/dashboard');
                  } else {
                    nav('/my-dashboard');
                  }
                } catch (err) {
                  toast.error('Google sign-in failed', err?.response?.data?.message || err?.message || 'Please try again');
                } finally {
                  setLoading(false);
                }
              }}
              className="w-full mt-2 inline-flex items-center justify-center gap-2 border border-[var(--bdr)] rounded-lg py-2.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--bg2)] transition-colors"
            >
              <span>Continue with Google</span>
            </button>
          </div>

          {/* Test creds */}
          <div className="mt-6 p-4 rounded-xl bg-[var(--bg)] border border-[var(--bdr)]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink3)] mb-2">🧪 Test credentials</p>
            <div className="space-y-1.5">
              {[['Admin','admin@fixerhub.com'],['Worker','ahmad@example.com'],['Client','sarah@example.com']].map(([r,e])=>(
                <button key={r} onClick={() => { setEmail(e); setPassword('Password123!'); }}
                  className="block w-full text-left text-xs text-brand-500 hover:underline px-2 py-1 rounded hover:bg-primary-l transition-colors">
                  {r}: {e}
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-sm text-[var(--ink2)] mt-6">
            Don't have an account?{' '}
            <Link to="/register" className="text-brand-500 font-semibold hover:underline">Join for free</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
