// src/pages/worker/WorkerDashboardPage.jsx
import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { workersAPI } from '@/services/api';
import { Avatar, Stars, StatusBadge, EmptyState, Skel } from '@/components/ui';
import WorkerLayout from './WorkerLayout';

function StatCard({ label, value, delta, icon, color='var(--primary)', delay=0 }) {
  return (
    <div className="fh-card p-5 hover:shadow-hover hover:-translate-y-0.5 transition-all duration-200" style={{animation:`fadeUp .4s ${delay}s ease both`}}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)]">{label}</span>
        <span className="text-xl">{icon}</span>
      </div>
      <div className="font-display text-2xl font-bold text-[var(--ink)] mb-1">{value}</div>
      {delta && <div className={`text-xs font-medium ${delta.startsWith('+') ? 'text-emerald-500' : 'text-[var(--ink3)]'}`}>{delta}</div>}
    </div>
  );
}

function EarningsChart({ data }) {
  if (!data?.length) return null;
  const max = Math.max(...data.map(m => parseFloat(m.earnings || 0)), 1);
  return (
    <div className="fh-card p-5" style={{animation:'fadeUp .4s .3s ease both'}}>
      <div className="flex items-center justify-between mb-5">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">Earnings</p>
          <h3 className="font-semibold text-[var(--ink)]">Last 6 months</h3>
        </div>
        <span className="text-2xl">💰</span>
      </div>
      <div className="flex items-end gap-2 h-24">
        {data.map((m, i) => {
          const h = ((parseFloat(m.earnings)||0) / max) * 96;
          const isCurrent = i === data.length - 1;
          return (
            <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
              <div className="relative w-full" style={{height:96}}>
                <div className="absolute bottom-0 left-0 right-0 rounded-t-md transition-all duration-500 group-hover:opacity-80" style={{height:Math.max(h,4), background: isCurrent ? 'var(--primary)' : 'var(--bdr)'}}/>
              </div>
              <span className={`text-[9px] font-medium ${isCurrent ? 'text-brand-500' : 'text-[var(--ink3)]'}`}>{m.month}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-4 pt-3 border-t border-[var(--bdr)] flex items-center justify-between text-xs text-[var(--ink2)]">
        <span>After 8% platform fee</span>
        <span className="font-semibold text-[var(--ink)]">${data.reduce((s,m)=>s+parseFloat(m.earnings||0),0).toLocaleString()}</span>
      </div>
    </div>
  );
}

export default function WorkerDashboardPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [data,      setData]      = useState(null);
  const [chart,     setChart]     = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [avail,     setAvail]     = useState(null);
  const [savingAvail, setSavingAvail] = useState(false);

  const load = useCallback(async () => {
    try {
      const [dash, c] = await Promise.all([
        workersAPI.dashboard(),
        workersAPI.earningsChart(6),
      ]);
      setData(dash);
      setChart(c);
      setAvail(dash.profile?.availability_status || 'offline');
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const changeAvail = async (s) => {
    setSavingAvail(true);
    try { await workersAPI.setAvail(s); setAvail(s); }
    finally { setSavingAvail(false); }
  };

  return (
    <WorkerLayout active="dashboard">
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between stagger-1">
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Good morning, {user?.full_name?.split(' ')[0]} 👋</h1>
            <p className="text-sm text-[var(--ink2)] mt-1">Here's what's happening with your gigs</p>
          </div>
          {/* Availability selector */}
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--ink2)] font-medium">Status:</span>
            {['available','busy','offline'].map(s => (
              <button key={s} onClick={() => changeAvail(s)} disabled={savingAvail}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition-all border ${avail===s ? 'bg-brand-500 text-white border-brand-500' : 'border-[var(--bdr)] text-[var(--ink2)] hover:border-brand-400'}`}>
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Stats */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1,2,3,4].map(i => <div key={i} className="fh-card p-5"><Skel h={60}/></div>)}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="This month" value={`$${parseFloat(data?.earnings?.this_month||0).toFixed(0)}`} delta={`+18% vs last month`} icon="💰" delay={.05}/>
            <StatCard label="Orders done" value={data?.jobs?.completed||0} delta={`+12 this week`} icon="✅" delay={.10}/>
            <StatCard label="Avg rating"  value={`${Number(data?.profile?.avg_rating||0).toFixed(1)}★`} icon="⭐" delay={.15}/>
            <StatCard label="Response rate" value="98%" delta="Top 1%" icon="⚡" delay={.20}/>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Gig performance */}
          <div className="lg:col-span-2 fh-card p-5" style={{animation:'fadeUp .4s .2s ease both'}}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">Performance</p>
                <h3 className="font-semibold text-[var(--ink)]">Gig performance</h3>
              </div>
              <Link to="/my-gigs" className="text-xs text-brand-500 font-medium hover:underline">Manage gigs →</Link>
            </div>
            {loading ? <Skel h={120}/> : (
              (data?.pendingJobs||[]).length === 0 ? (
                <EmptyState icon="🎯" title="No active gigs yet" subtitle="Create your first gig to start getting orders."
                  action="Create a gig" onAction={() => nav('/gigs/create')}/>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-4 gap-3 pb-2 border-b border-[var(--bdr)] text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)]">
                    <div className="col-span-2">Gig</div><div>Orders</div><div>Revenue</div>
                  </div>
                  {(data?.pendingJobs||[]).slice(0,5).map(job => (
                    <div key={job.id} className="grid grid-cols-4 gap-3 py-2 items-center border-b border-[var(--bdr)] last:border-0">
                      <div className="col-span-2">
                        <div className="text-sm font-medium text-[var(--ink)] line-clamp-1">{job.description?.slice(0,40)}</div>
                        <div className="w-full h-1 bg-[var(--bdr)] rounded-full mt-1.5 overflow-hidden">
                          <div className="h-full bg-brand-500 rounded-full" style={{width:`${Math.min(100,(job.quoted_price/200)*100)}%`}}/>
                        </div>
                      </div>
                      <div className="text-sm text-[var(--ink2)]">{job.estimated_hours||1}</div>
                      <div className="text-sm font-semibold text-[var(--ink)]">${job.quoted_price}</div>
                    </div>
                  ))}
                </div>
              )
            )}
          </div>

          {/* Chart */}
          <EarningsChart data={chart}/>
        </div>

        {/* Recent orders */}
        <div className="fh-card p-5" style={{animation:'fadeUp .4s .4s ease both'}}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">Orders</p>
              <h3 className="font-semibold text-[var(--ink)]">Active &amp; pending</h3>
            </div>
            <Link to="/orders" className="text-xs text-brand-500 font-medium hover:underline">View all →</Link>
          </div>
          {loading ? <Skel h={120}/> : (
            (data?.pendingJobs||[]).length === 0 ? (
              <EmptyState icon="📭" title="No orders yet" subtitle="Orders from clients will appear here."/>
            ) : (
              <div className="divide-y divide-[var(--bdr)]">
                {(data?.pendingJobs||[]).slice(0,5).map(job => (
                  <Link key={job.id} to={`/bookings/${job.id}`} className="flex items-center gap-4 py-4 hover:bg-[var(--bg)] -mx-5 px-5 transition-colors group">
                    <div className="w-10 h-10 rounded-xl bg-primary-l flex items-center justify-center text-xl flex-shrink-0">
                      {job.emoji || '🔧'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold text-[var(--ink)] line-clamp-1">{job.description}</div>
                      <div className="text-xs text-[var(--ink2)] mt-0.5">
                        {job.client_name} · {job.scheduled_at ? new Date(job.scheduled_at).toLocaleDateString() : 'Pending'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0">
                      <span className="font-display text-base font-bold text-[var(--ink)]">${job.quoted_price}</span>
                      <StatusBadge status={job.status}/>
                    </div>
                  </Link>
                ))}
              </div>
            )
          )}
        </div>

        {/* Recent reviews */}
        <div className="fh-card p-5" style={{animation:'fadeUp .4s .5s ease both'}}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">Feedback</p>
              <h3 className="font-semibold text-[var(--ink)]">Latest reviews</h3>
            </div>
          </div>
          <div className="divide-y divide-[var(--bdr)]">
            {[
              {name:'Sarah J.',  rating:5, comment:'Ahmad was exceptional — arrived on time, clean work. Highly recommend!', ago:'2 days ago'},
              {name:'Mike R.',   rating:5, comment:'Smart home setup done perfectly. Will hire again for any future work.',   ago:'5 days ago'},
              {name:'Fatima A.', rating:4, comment:'Good work, fixed the issue quickly. Very professional.',                 ago:'1 week ago'},
            ].map((r,i) => (
              <div key={i} className="flex items-start gap-3 py-4">
                <Avatar name={r.name} size={36}/>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-semibold text-[var(--ink)]">{r.name}</span>
                    <Stars rating={r.rating} size={11}/>
                    <span className="text-[10px] text-[var(--ink3)] ml-auto">{r.ago}</span>
                  </div>
                  <p className="text-sm text-[var(--ink2)] leading-relaxed">{r.comment}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </WorkerLayout>
  );
}
