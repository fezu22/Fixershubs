// src/pages/client/ReferralPage.jsx
import { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import ClientLayout from './ClientLayout';
import { toast } from '@/components/ui';

export default function ReferralPage() {
  const { user } = useAuth();
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [copied,  setCopied]  = useState(false);

  const token = localStorage.getItem('fh_token');
  const hdr   = { Authorization:`Bearer ${token}` };

  useEffect(() => {
    Promise.all([
      fetch('/api/referrals/my-code', { headers:hdr }).then(r=>r.json()),
      fetch('/api/referrals/stats',   { headers:hdr }).then(r=>r.json()),
    ]).then(([codeRes, statsRes]) => {
      setData({ ...codeRes.data, ...statsRes.data });
    }).catch(()=>{}).finally(() => setLoading(false));
  }, []);

  const copy = () => {
    navigator.clipboard.writeText(data?.link || '').then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success('Link copied!', 'Share it with friends');
    });
  };

  const share = (platform) => {
    const link = data?.link;
    const text = `Join FixerHub — hire verified local workers! Use my referral link for a $10 welcome credit:`;
    const urls = {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(text + ' ' + link)}`,
      twitter:  `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
    };
    window.open(urls[platform], '_blank');
  };

  return (
    <ClientLayout active="referrals">
      <div className="max-w-2xl space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Refer & Earn</h1>
          <p className="text-sm text-[var(--ink2)] mt-1">Invite friends, earn $10 credit for each successful referral</p>
        </div>

        {/* Stats */}
        {!loading && data && (
          <div className="grid grid-cols-3 gap-4">
            {[
              { label:'Referrals', value: data.total_refs || 0, icon:'👥' },
              { label:'Total earned', value: `$${data.balance?.earned || 0}`, icon:'💰' },
              { label:'Available', value: `$${data.balance?.available || 0}`, icon:'🎁' },
            ].map(s => (
              <div key={s.label} className="fh-card p-4 text-center">
                <div className="text-2xl mb-1">{s.icon}</div>
                <div className="font-display text-xl font-bold text-[var(--ink)]">{s.value}</div>
                <div className="text-xs text-[var(--ink3)]">{s.label}</div>
              </div>
            ))}
          </div>
        )}

        {/* Referral link */}
        <div className="fh-card p-5">
          <h2 className="font-semibold text-[var(--ink)] mb-4">Your referral link</h2>
          <div className="flex gap-2 mb-4">
            <div className="flex-1 fh-input text-sm truncate flex items-center">
              {data?.link || 'Loading…'}
            </div>
            <button onClick={copy} className="btn btn-primary btn-sm px-4 flex-shrink-0">
              {copied ? '✓ Copied!' : 'Copy'}
            </button>
          </div>

          {/* Share buttons */}
          <div className="flex gap-2">
            <button onClick={() => share('whatsapp')}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2"
              style={{ background:'#25D366' }}>
              <span>📱</span> WhatsApp
            </button>
            <button onClick={() => share('twitter')}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2"
              style={{ background:'#1DA1F2' }}>
              <span>🐦</span> Twitter
            </button>
            <button onClick={() => share('facebook')}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2"
              style={{ background:'#1877F2' }}>
              <span>📘</span> Facebook
            </button>
          </div>
        </div>

        {/* How it works */}
        <div className="fh-card p-5">
          <h2 className="font-semibold text-[var(--ink)] mb-4">How it works</h2>
          <div className="space-y-4">
            {[
              { step:1, icon:'🔗', title:'Share your link',    desc:'Send your unique referral link to friends and family' },
              { step:2, icon:'📝', title:'They sign up',       desc:'Your friend creates a FixerHub account using your link' },
              { step:3, icon:'✅', title:'They book a service', desc:'Your friend completes their first booking on the platform' },
              { step:4, icon:'💰', title:'You earn $10',       desc:'Credits are automatically added to your account' },
            ].map(s => (
              <div key={s.step} className="flex items-start gap-4">
                <div className="w-9 h-9 rounded-xl bg-primary-l flex items-center justify-center text-xl flex-shrink-0">{s.icon}</div>
                <div>
                  <div className="text-sm font-semibold text-[var(--ink)]">{s.title}</div>
                  <div className="text-xs text-[var(--ink2)] mt-0.5">{s.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Referral history */}
        {data?.refs?.length > 0 && (
          <div className="fh-card p-5">
            <h2 className="font-semibold text-[var(--ink)] mb-4">Referral history</h2>
            <div className="divide-y divide-[var(--bdr)]">
              {data.refs.map((r, i) => (
                <div key={i} className="py-3 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center text-white text-xs font-bold">
                    {(r.referred?.full_name||'?')[0].toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <div className="text-sm font-medium text-[var(--ink)]">{r.referred?.full_name}</div>
                    <div className="text-xs text-[var(--ink3)]">Joined {new Date(r.referred?.createdAt).toLocaleDateString()}</div>
                  </div>
                  <span className={`badge ${r.status==='rewarded'?'badge-green':'badge-amber'}`}>
                    {r.status === 'rewarded' ? '✓ $10 earned' : 'Pending booking'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </ClientLayout>
  );
}
