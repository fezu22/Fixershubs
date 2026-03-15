// src/pages/client/ClientDashboardPage.jsx
import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { bookingsAPI, workersAPI } from '@/services/api';
import { Avatar, StatusBadge, EmptyState, Skel } from '@/components/ui';
import GigCard from '@/components/gigs/GigCard';
import ClientLayout from './ClientLayout';

export default function ClientDashboardPage() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [bookings,  setBookings]  = useState([]);
  const [featured,  setFeatured]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [bookTarget,setBookTarget]= useState(null);

  const load = useCallback(async () => {
    try {
      const [b, w] = await Promise.all([
        bookingsAPI.listMine({ status:'pending,accepted,in_progress', limit:5 }),
        workersAPI.search({ sort:'reputation', limit:4 }),
      ]);
      setBookings(Array.isArray(b) ? b : b.data || []);
      setFeatured(w.workers || []);
    } catch {}
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const stats = [
    { label:'Active bookings', value: bookings.filter(b=>['pending','accepted','in_progress'].includes(b.status)).length, icon:'📋' },
    { label:'Jobs completed',  value: 24,   icon:'✅', delta:'+2 this month' },
    { label:'Total spent',     value: '$840',icon:'💳' },
    { label:'Saved workers',   value: 7,    icon:'❤️' },
  ];

  return (
    <ClientLayout active="overview">
      <div className="space-y-6">
        {/* Header */}
        <div className="stagger-1">
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Welcome back, {user?.full_name?.split(' ')[0]} 👋</h1>
          <p className="text-sm text-[var(--ink2)] mt-1">Here's everything happening with your bookings</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger-2">
          {stats.map((s, i) => (
            <div key={s.label} className="fh-card p-5 hover:shadow-hover hover:-translate-y-0.5 transition-all duration-200" style={{animation:`fadeUp .4s ${.05+i*.05}s ease both`}}>
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)]">{s.label}</span>
                <span className="text-xl">{s.icon}</span>
              </div>
              <div className="font-display text-2xl font-bold text-[var(--ink)]">{s.value}</div>
              {s.delta && <div className="text-xs text-emerald-500 mt-1">{s.delta}</div>}
            </div>
          ))}
        </div>

        {/* Active bookings */}
        <div className="fh-card p-5" style={{animation:'fadeUp .4s .2s ease both'}}>
          <div className="flex items-center justify-between mb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">In progress</p>
              <h3 className="font-semibold text-[var(--ink)]">Active bookings</h3>
            </div>
            <Link to="/my-bookings" className="text-xs text-brand-500 font-medium hover:underline">View all →</Link>
          </div>
          {loading ? <Skel h={120}/> : bookings.length === 0 ? (
            <EmptyState icon="📭" title="No active bookings" subtitle="Book a service to get started."
              action="Browse gigs" onAction={() => nav('/workers')}/>
          ) : (
            <div className="divide-y divide-[var(--bdr)]">
              {bookings.map(b => (
                <Link key={b.id} to={`/bookings/${b.id}`} className="flex items-center gap-4 py-4 hover:bg-[var(--bg)] -mx-5 px-5 transition-colors group">
                  <Avatar name={b.worker_name || 'Worker'} size={40}/>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-[var(--ink)]">{b.worker_name} — {b.category}</div>
                    <div className="text-xs text-[var(--ink2)] mt-0.5 line-clamp-1">{b.description}</div>
                    <div className="text-xs text-[var(--ink3)] mt-0.5">
                      📅 {b.scheduled_at ? new Date(b.scheduled_at).toLocaleDateString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) : 'TBD'}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    <span className="font-display text-base font-bold text-[var(--ink)]">${b.quoted_price}</span>
                    <StatusBadge status={b.status}/>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* ID verification alert */}
        {!user?.is_id_verified && (
          <div className="flex items-start gap-4 p-5 rounded-2xl border-2 border-amber-300 bg-[var(--warn-l)]" style={{animation:'fadeUp .4s .3s ease both'}}>
            <span className="text-2xl flex-shrink-0">🔒</span>
            <div className="flex-1">
              <h3 className="font-semibold text-amber-800">Verify your identity</h3>
              <p className="text-sm text-amber-700 mt-0.5">Complete ID verification to unlock full platform access and build trust with providers.</p>
            </div>
            <Link to="/verify" className="btn btn-sm flex-shrink-0" style={{background:'#F59E0B',color:'#fff'}}>Verify now</Link>
          </div>
        )}

        {/* Recommended */}
        {featured.length > 0 && (
          <div style={{animation:'fadeUp .4s .4s ease both'}}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">For you</p>
                <h3 className="font-semibold text-[var(--ink)]">Recommended gigs</h3>
              </div>
              <Link to="/workers" className="text-xs text-brand-500 font-medium hover:underline">Browse all →</Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {featured.map((w, i) => (
                <GigCard key={w.worker_id||w.id} worker={{...w,id:w.worker_id||w.id}} onBook={setBookTarget} delay={i*.06}/>
              ))}
            </div>
          </div>
        )}
      </div>
    </ClientLayout>
  );
}
