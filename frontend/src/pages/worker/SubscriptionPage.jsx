// src/pages/worker/SubscriptionPage.jsx
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import WorkerLayout from './WorkerLayout';
import { Btn, toast } from '@/components/ui';

const PLANS = [
  {
    key:         'free',
    name:        'Free',
    price:       0,
    billing:     'forever',
    color:       'var(--bdr)',
    highlight:   false,
    features: [
      ['Up to 3 active gigs',     true ],
      ['Standard search ranking', true ],
      ['7-day analytics',         true ],
      ['8% platform fee',         true ],
      ['Email support',           true ],
      ['Instant job access',      false],
      ['Video consultation',      false],
      ['Promoted gig slots',      false],
      ['Analytics 90 days',       false],
      ['Custom profile URL',      false],
    ],
  },
  {
    key:         'pro',
    name:        'Pro',
    price:       19,
    billing:     '/month',
    color:       '#4F46E5',
    highlight:   true,
    badge:       'Most Popular',
    features: [
      ['Up to 15 active gigs',    true ],
      ['Priority search ranking', true ],
      ['90-day analytics',        true ],
      ['7% platform fee',         true ],
      ['Live chat support',       true ],
      ['Instant job access',      true ],
      ['Video consultation',      true ],
      ['1 promoted gig slot',     true ],
      ['Custom profile URL',      true ],
      ['Advanced analytics',      false],
    ],
  },
  {
    key:         'elite',
    name:        'Elite',
    price:       49,
    billing:     '/month',
    color:       '#F59E0B',
    highlight:   false,
    features: [
      ['Unlimited active gigs',   true ],
      ['Top search placement',    true ],
      ['1-year analytics',        true ],
      ['6% platform fee (best)',  true ],
      ['Dedicated account mgr',   true ],
      ['Instant job access',      true ],
      ['Unlimited video consults', true ],
      ['3 promoted gig slots',    true ],
      ['Custom profile URL',      true ],
      ['Elite Pro badge',         true ],
    ],
  },
];

export default function SubscriptionPage() {
  const { user } = useAuth();
  const nav      = useNavigate();
  const [current,    setCurrent]    = useState('free');
  const [upgrading,  setUpgrading]  = useState(null);
  const [invoices,   setInvoices]   = useState([]);
  const [tab,        setTab]        = useState('plans');

  useEffect(() => {
    fetch('/api/subscriptions/mine', { headers:{ Authorization:`Bearer ${localStorage.getItem('fh_token')}` } })
      .then(r=>r.json()).then(d => setCurrent(d.data?.plan || 'free')).catch(()=>{});
    fetch('/api/subscriptions/invoices', { headers:{ Authorization:`Bearer ${localStorage.getItem('fh_token')}` } })
      .then(r=>r.json()).then(d => setInvoices(d.data || [])).catch(()=>{});
  }, []);

  const upgrade = async (plan) => {
    if (plan === current) return;
    setUpgrading(plan);
    try {
      const res  = await fetch('/api/subscriptions/upgrade', {
        method:  'POST',
        headers: { 'Content-Type':'application/json', Authorization:`Bearer ${localStorage.getItem('fh_token')}` },
        body:    JSON.stringify({ plan, payment_method_id:'pm_test' }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      setCurrent(plan);
      toast.success(`Upgraded to ${plan}!`, 'Your new features are now active.');
    } catch (err) {
      toast.error('Upgrade failed', err.message);
    } finally { setUpgrading(null); }
  };

  return (
    <WorkerLayout active="subscription">
      <div className="max-w-4xl">
        {/* Header */}
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Subscription</h1>
          <p className="text-sm text-[var(--ink2)] mt-1">Manage your plan and unlock more features</p>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-[var(--bdr)]">
          {[['plans','Plans'],['billing','Billing History']].map(([k,l]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`px-4 py-3 text-sm font-medium transition-colors border-b-2 ${tab===k?'border-brand-500 text-brand-500':'border-transparent text-[var(--ink2)] hover:text-[var(--ink)]'}`}>
              {l}
            </button>
          ))}
        </div>

        {tab === 'plans' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLANS.map(plan => (
              <div key={plan.key} className={`fh-card p-5 flex flex-col relative overflow-hidden ${plan.highlight ? 'border-2 border-brand-500' : ''}`}>

                {plan.badge && (
                  <div className="absolute top-0 right-0 bg-brand-500 text-white text-[9px] font-black px-3 py-1 rounded-bl-xl">{plan.badge}</div>
                )}

                {current === plan.key && (
                  <div className="absolute top-0 left-0 bg-emerald-500 text-white text-[9px] font-black px-3 py-1 rounded-br-xl">Current Plan</div>
                )}

                {/* Plan header */}
                <div className="mb-5 mt-4">
                  <div className="font-display text-lg font-bold text-[var(--ink)]" style={{color:plan.color}}>{plan.name}</div>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="font-display text-3xl font-black text-[var(--ink)]">${plan.price}</span>
                    <span className="text-sm text-[var(--ink3)]">{plan.billing}</span>
                  </div>
                </div>

                {/* Features */}
                <ul className="space-y-2.5 flex-1 mb-5">
                  {plan.features.map(([label, included]) => (
                    <li key={label} className="flex items-center gap-2.5 text-sm">
                      <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] flex-shrink-0 ${included?'bg-emerald-100 text-emerald-600':'bg-[var(--bdr)] text-[var(--ink3)]'}`}>
                        {included ? '✓' : '✗'}
                      </span>
                      <span className={included ? 'text-[var(--ink)]' : 'text-[var(--ink3)] line-through'}>{label}</span>
                    </li>
                  ))}
                </ul>

                {/* CTA */}
                {plan.price === 0 ? (
                  <button className="w-full py-2.5 rounded-xl text-sm font-semibold border border-[var(--bdr)] text-[var(--ink2)]" disabled>Free forever</button>
                ) : current === plan.key ? (
                  <button className="w-full py-2.5 rounded-xl text-sm font-semibold bg-emerald-50 text-emerald-600 border border-emerald-200" disabled>✓ Active</button>
                ) : (
                  <Btn onClick={() => upgrade(plan.key)} loading={upgrading === plan.key}
                    className="w-full justify-center"
                    style={{ background: plan.color, borderColor: plan.color }}>
                    {current === 'free' ? `Upgrade to ${plan.name}` : `Switch to ${plan.name}`}
                  </Btn>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === 'billing' && (
          <div className="fh-card">
            {invoices.length === 0 ? (
              <div className="p-10 text-center text-[var(--ink2)] text-sm">No billing history yet</div>
            ) : (
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--bdr)]">
                    <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-[var(--ink3)]">Date</th>
                    <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-[var(--ink3)]">Amount</th>
                    <th className="text-left px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-[var(--ink3)]">Status</th>
                    <th className="text-right px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-[var(--ink3)]">Invoice</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv, i) => (
                    <tr key={i} className="border-b border-[var(--bdr)] last:border-0">
                      <td className="px-5 py-4 text-sm text-[var(--ink)]">{new Date(inv.date).toLocaleDateString()}</td>
                      <td className="px-5 py-4 text-sm font-semibold text-[var(--ink)]">${inv.amount}</td>
                      <td className="px-5 py-4"><span className="badge badge-green">✓ Paid</span></td>
                      <td className="px-5 py-4 text-right">
                        {inv.invoice_url && <a href={inv.invoice_url} target="_blank" rel="noopener" className="text-xs text-brand-500 hover:underline">Download</a>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </WorkerLayout>
  );
}
