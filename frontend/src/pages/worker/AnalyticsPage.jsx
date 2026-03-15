// src/pages/worker/AnalyticsPage.jsx
import { useState, useEffect } from 'react';
import WorkerLayout from './WorkerLayout';
import { Skel } from '@/components/ui';

// ── Mini chart using CSS ──────────────────────────────────────────
function BarChart({ data, valueKey = 'revenue', labelKey = '_id', color = 'var(--primary)' }) {
  if (!data?.length) return <div className="text-xs text-[var(--ink3)] py-4 text-center">No data yet</div>;
  const max = Math.max(...data.map(d => parseFloat(d[valueKey] || 0)), 1);
  return (
    <div className="flex items-end gap-1.5 h-28 pt-2">
      {data.map((d, i) => {
        const h   = ((parseFloat(d[valueKey])||0) / max) * 100;
        const lbl = String(d[labelKey] || '').slice(-5);
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-1 group">
            <div className="relative w-full cursor-pointer" style={{ height:96 }}>
              <div className="absolute bottom-0 left-0 right-0 rounded-t-md transition-all duration-500"
                style={{ height:`${Math.max(h,3)}%`, background:color, opacity:0.8 }}/>
              {/* Tooltip */}
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 hidden group-hover:block z-10">
                <div className="bg-[var(--ink)] text-white text-[9px] px-1.5 py-0.5 rounded whitespace-nowrap">
                  ${parseFloat(d[valueKey]||0).toFixed(0)}
                </div>
              </div>
            </div>
            <span className="text-[8px] text-[var(--ink3)]">{lbl}</span>
          </div>
        );
      })}
    </div>
  );
}

function DonutChart({ data }) {
  if (!data?.length) return <div className="text-xs text-[var(--ink3)] text-center py-4">No data</div>;
  const total  = data.reduce((s, d) => s + (d.count || 0), 0);
  const COLORS = ['#4F46E5','#06B6D4','#10B981','#F59E0B','#EF4444'];
  let offset   = 0;
  const radius = 40;
  const circ   = 2 * Math.PI * radius;

  return (
    <div className="flex items-center gap-4">
      <svg width={100} height={100} viewBox="0 0 100 100">
        {data.map((d, i) => {
          const pct  = (d.count / total);
          const dash = pct * circ;
          const gap  = circ - dash;
          const el   = (
            <circle key={i} cx="50" cy="50" r={radius}
              fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth={16}
              strokeDasharray={`${dash} ${gap}`}
              strokeDashoffset={-offset * circ}
              transform="rotate(-90 50 50)"/>
          );
          offset += pct;
          return el;
        })}
      </svg>
      <div className="flex-1 space-y-1.5">
        {data.map((d, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background:COLORS[i % COLORS.length] }}/>
            <span className="text-[var(--ink2)] capitalize flex-1">{(d._id||'Direct').replace('_',' ')}</span>
            <span className="font-semibold text-[var(--ink)]">{d.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [overview,   setOverview]   = useState(null);
  const [revenue,    setRevenue]    = useState([]);
  const [traffic,    setTraffic]    = useState([]);
  const [gigs,       setGigs]       = useState([]);
  const [period,     setPeriod]     = useState('monthly');
  const [loading,    setLoading]    = useState(true);

  const token = localStorage.getItem('fh_token');
  const hdr   = { Authorization:`Bearer ${token}` };

  useEffect(() => {
    setLoading(true);
    Promise.all([
      fetch('/api/analytics/overview',        { headers:hdr }).then(r=>r.json()),
      fetch(`/api/analytics/revenue-chart?period=${period}`, { headers:hdr }).then(r=>r.json()),
      fetch('/api/analytics/traffic',          { headers:hdr }).then(r=>r.json()),
      fetch('/api/analytics/gig-performance',  { headers:hdr }).then(r=>r.json()),
    ]).then(([ov, rv, tr, gp]) => {
      setOverview(ov.data);
      setRevenue(rv.data || []);
      setTraffic(tr.data || []);
      setGigs(gp.data    || []);
    }).catch(()=>{}).finally(() => setLoading(false));
  }, [period]);

  const metrics = overview ? [
    { label:'Profile views',   value: overview.views_7d,          delta:`${overview.view_delta > 0 ? '+' : ''}${overview.view_delta}%`,  up: overview.view_delta >= 0, icon:'👁️' },
    { label:'New bookings',    value: overview.bookings_7d,        delta:'this week',  up:true, icon:'📋' },
    { label:'Revenue (30d)',   value: `$${overview.revenue_30d}`,  delta:'after fees', up:true, icon:'💰' },
    { label:'Conversion rate', value: `${overview.conversion_rate}%`, delta:'views→books', up:true, icon:'📈' },
  ] : [];

  return (
    <WorkerLayout active="analytics">
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Analytics</h1>
            <p className="text-sm text-[var(--ink2)] mt-1">Track your performance and growth</p>
          </div>
          <select value={period} onChange={e => setPeriod(e.target.value)}
            className="fh-select text-sm w-36">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
          </select>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {loading ? [1,2,3,4].map(i => <div key={i} className="fh-card p-5"><Skel h={60}/></div>) :
            metrics.map((m, i) => (
              <div key={m.label} className="fh-card p-5 hover:shadow-hover transition-all"
                style={{ animation:`fadeUp .4s ${i*.05}s ease both` }}>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)]">{m.label}</span>
                  <span className="text-xl">{m.icon}</span>
                </div>
                <div className="font-display text-2xl font-bold text-[var(--ink)]">{m.value}</div>
                <div className={`text-xs font-medium mt-1 ${m.up ? 'text-emerald-500' : 'text-red-500'}`}>{m.delta}</div>
              </div>
            ))
          }
        </div>

        {/* Revenue + Traffic */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 fh-card p-5" style={{ animation:'fadeUp .4s .2s ease both' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">Revenue</p>
                <h3 className="font-semibold text-[var(--ink)]">Earnings over time</h3>
              </div>
              <div className="text-sm font-bold text-brand-500">
                Total: ${revenue.reduce((s,d) => s + parseFloat(d.revenue||0), 0).toLocaleString()}
              </div>
            </div>
            {loading ? <Skel h={112}/> : <BarChart data={revenue} valueKey="revenue" labelKey="_id"/>}
          </div>

          <div className="fh-card p-5" style={{ animation:'fadeUp .4s .25s ease both' }}>
            <div className="mb-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">Traffic sources</p>
              <h3 className="font-semibold text-[var(--ink)]">Where clients find you</h3>
            </div>
            {loading ? <Skel h={120}/> : <DonutChart data={traffic}/>}
          </div>
        </div>

        {/* Gig performance */}
        <div className="fh-card p-5" style={{ animation:'fadeUp .4s .3s ease both' }}>
          <div className="mb-5">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-1">Gigs</p>
            <h3 className="font-semibold text-[var(--ink)]">Performance by gig</h3>
          </div>
          {loading ? <Skel h={120}/> : gigs.length === 0 ? (
            <div className="text-sm text-[var(--ink2)] text-center py-6">No gig data yet</div>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--bdr)]">
                  {['Gig','Views','Bookings','Messages','Conv. Rate'].map(h => (
                    <th key={h} className="text-left py-2 text-[10px] font-bold uppercase tracking-wider text-[var(--ink3)] first:pl-0 px-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gigs.slice(0,8).map((g,i) => (
                  <tr key={i} className="border-b border-[var(--bdr)] last:border-0">
                    <td className="py-3 text-sm font-medium text-[var(--ink)] max-w-[160px]">
                      <div className="truncate">{g.gig_title}</div>
                    </td>
                    <td className="py-3 px-3 text-sm text-[var(--ink2)]">{g.views}</td>
                    <td className="py-3 px-3 text-sm text-[var(--ink2)]">{g.bookings}</td>
                    <td className="py-3 px-3 text-sm text-[var(--ink2)]">{g.messages}</td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-[var(--bdr)] overflow-hidden max-w-[60px]">
                          <div className="h-full rounded-full bg-brand-500" style={{ width:`${Math.min(100,(g.conversion||0)*100)}%` }}/>
                        </div>
                        <span className="text-xs text-[var(--ink)]">{((g.conversion||0)*100).toFixed(1)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </WorkerLayout>
  );
}
