// src/pages/HomePage.jsx
import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { categoriesAPI, workersAPI } from '@/services/api';
import GigCard from '@/components/gigs/GigCard';
import BookingModal from '@/components/booking/BookingModal';

const PLACEHOLDERS = ['AC Repair in Rawalpindi','Plumber in Dubai','Math Tutor online','Electrician near me','Laptop repair same day'];

const STEPS = [
  {n:'01',icon:'📍',title:'Pick your location',desc:'Find verified workers near you with live availability status.'},
  {n:'02',icon:'🔍',title:'Browse & compare gigs',desc:'Filter by service, price and rating. View packages and reviews.'},
  {n:'03',icon:'💬',title:'Chat & confirm',desc:'Message providers, share photos, lock in the details.'},
  {n:'04',icon:'🔒',title:'Pay via escrow',desc:'Funds held safely until you confirm job is done. Zero risk.'},
];

const TRUST = [
  {icon:'🆔',title:'Government ID verified',desc:'Every provider verified before joining.'},
  {icon:'🔒',title:'Escrow payments',desc:'Money released only after job completion.'},
  {icon:'📍',title:'Live GPS tracking',desc:'Track your provider from acceptance to finish.'},
  {icon:'⭐',title:'Verified reviews',desc:'Only clients who completed jobs can leave reviews.'},
];

function useCounterAnimation(target, duration = 1500, start = false) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!start || typeof target !== 'number') return;
    let s = 0;
    const step = target / (duration / 16);
    const t = setInterval(() => {
      s = Math.min(s + step, target);
      setCount(Math.round(s));
      if (s >= target) clearInterval(t);
    }, 16);
    return () => clearInterval(t);
  }, [target, duration, start]);
  return count;
}

function StatItem({ value, suffix='', label, start }) {
  const isNum = typeof value === 'number';
  const count = useCounterAnimation(isNum ? value : 0, 1400, start);
  return (
    <div className="text-center">
      <div className="font-display text-3xl lg:text-4xl font-bold text-white">
        {isNum ? count.toLocaleString() : value}{suffix}
      </div>
      <div className="text-sm text-white/60 mt-1">{label}</div>
    </div>
  );
}

export default function HomePage() {
  const nav = useNavigate();
  const [search,     setSearch]     = useState('');
  const [phIdx,      setPhIdx]      = useState(0);
  const [cats,       setCats]       = useState([]);
  const [featured,   setFeatured]   = useState([]);
  const [bookTarget, setBookTarget] = useState(null);
  const [heroVis,    setHeroVis]    = useState(false);
  const [statsVis,   setStatsVis]   = useState(false);
  const statsRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => setHeroVis(true), 80);
    const id = setInterval(() => setPhIdx(i => (i+1) % PLACEHOLDERS.length), 3200);
    return () => { clearTimeout(t); clearInterval(id); };
  }, []);

  useEffect(() => {
    const ob = new IntersectionObserver(([e]) => { if (e.isIntersecting) setStatsVis(true); }, { threshold:.3 });
    if (statsRef.current) ob.observe(statsRef.current);
    return () => ob.disconnect();
  }, []);

  useEffect(() => {
    categoriesAPI.list().then(setCats).catch(() => {});
    workersAPI.search({ sort:'reputation', limit:8 }).then(r => setFeatured(r.workers || [])).catch(() => {});
  }, []);

  const FALLBACK_CATS = [
    {id:'1',slug:'electrical',name:'Electrical',emoji:'⚡',worker_count:6140},
    {id:'2',slug:'plumbing',name:'Plumbing',emoji:'🔧',worker_count:4280},
    {id:'3',slug:'ac-repair',name:'AC Repair',emoji:'❄️',worker_count:3890},
    {id:'4',slug:'tutoring',name:'Tutoring',emoji:'📚',worker_count:11200},
    {id:'5',slug:'cleaning',name:'Cleaning',emoji:'🧹',worker_count:5670},
    {id:'6',slug:'computer-repair',name:'Computer Repair',emoji:'💻',worker_count:7310},
    {id:'7',slug:'painting',name:'Painting',emoji:'🎨',worker_count:2940},
    {id:'8',slug:'fitness-training',name:'Fitness Training',emoji:'🏋️',worker_count:4520},
    {id:'9',slug:'phone-repair',name:'Phone Repair',emoji:'📱',worker_count:9450},
    {id:'10',slug:'babysitting',name:'Babysitting',emoji:'👶',worker_count:2760},
    {id:'11',slug:'driving',name:'Driving',emoji:'🚗',worker_count:3180},
    {id:'12',slug:'home-maintenance',name:'Home Maintenance',emoji:'🏠',worker_count:8200},
  ];
  const displayCats = cats.length ? cats : FALLBACK_CATS;

  return (
    <div className="pt-16">

      {/* ── HERO ──────────────────────────────────────── */}
      <section className="relative min-h-[92vh] flex items-center overflow-hidden" style={{ background:'linear-gradient(135deg, #0A0F1E 0%, #1e1b4b 100%)' }}>
        <div className="absolute inset-0 hero-pattern"/>
        <div className="absolute top-1/3 right-1/4 w-96 h-96 rounded-full opacity-[.08]" style={{background:'#4F46E5',filter:'blur(80px)'}}/>
        <div className="absolute bottom-1/4 left-1/3 w-64 h-64 rounded-full opacity-[.06]" style={{background:'#06B6D4',filter:'blur(60px)'}}/>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div style={{ opacity:heroVis?1:0, transform:heroVis?'none':'translateY(20px)', transition:'all .7s ease' }}>

            {/* Live badge */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full mb-7" style={{background:'rgba(129,140,248,.1)',border:'1px solid rgba(129,140,248,.2)'}}>
              <span className="w-2 h-2 rounded-full bg-emerald-400 flex-shrink-0" style={{animation:'pulseDot 2s infinite'}}/>
              <span className="text-sm text-white/80">50,000+ verified skill providers worldwide</span>
            </div>

            <h1 className="font-display text-5xl md:text-6xl lg:text-7xl font-bold text-white leading-[1.08] tracking-tight mb-6" style={{animation:heroVis?'fadeUp .6s ease both':'none'}}>
              Find any skill,<br/><span style={{color:'#818CF8'}}>hire with confidence.</span>
            </h1>
            <p className="text-lg text-white/65 leading-relaxed mb-10 max-w-xl" style={{animation:heroVis?'fadeUp .6s .08s ease both':'none'}}>
              ID-verified workers for home services, tech repairs, tutoring & more. Escrow-protected payments.
            </p>

            {/* Search */}
            <div className="flex gap-2 p-2 rounded-2xl mb-8 max-w-xl" style={{background:'rgba(255,255,255,.07)',border:'1px solid rgba(255,255,255,.12)',animation:heroVis?'fadeUp .6s .16s ease both':'none'}}>
              <div className="flex items-center flex-1 gap-2 px-3">
                <svg className="w-4 h-4 text-white/40 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/></svg>
                <input value={search} onChange={e => setSearch(e.target.value)}
                  placeholder={`Try "${PLACEHOLDERS[phIdx]}"`}
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-white/35 focus:outline-none"
                  onKeyDown={e => e.key==='Enter' && nav(`/workers${search?`?q=${search}`:''}`)}/>
              </div>
              <button onClick={() => nav(`/workers${search?`?q=${search}`:''}`)} className="btn btn-primary btn-md rounded-xl flex-shrink-0 px-6">Search</button>
            </div>

            {/* Category pills */}
            <div className="flex flex-wrap gap-2" style={{animation:heroVis?'fadeUp .6s .24s ease both':'none'}}>
              {['Electrical','Plumbing','AC Repair','Tutoring','Cleaning','Computer Repair','Fitness','Painting'].map(c => (
                <button key={c} onClick={() => nav(`/workers?category=${c.toLowerCase().replace(/ /g,'-')}`)}
                  className="text-xs px-3 py-1.5 rounded-full text-white/75 transition-all hover:text-white"
                  style={{background:'rgba(255,255,255,.07)',border:'1px solid rgba(255,255,255,.12)'}}
                  onMouseEnter={e => e.target.style.background='rgba(255,255,255,.14)'}
                  onMouseLeave={e => e.target.style.background='rgba(255,255,255,.07)'}>
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Stats */}
          <div ref={statsRef} className="mt-20 pt-10 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-8">
            <StatItem value={50000} suffix="+" label="Verified providers" start={statsVis}/>
            <StatItem value="2.4M"  label="Jobs completed"      start={statsVis}/>
            <StatItem value={180}   suffix="+" label="Countries"  start={statsVis}/>
            <StatItem value="4.9★"  label="Avg rating"          start={statsVis}/>
          </div>
        </div>
      </section>

      {/* ── CATEGORIES ────────────────────────────────── */}
      <section className="py-16 bg-[var(--bg)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between mb-10">
            <div><p className="kicker">Services</p><h2 className="s-title">Browse every category</h2></div>
            <button onClick={() => nav('/categories')} className="btn btn-outline btn-sm hidden sm:inline-flex">All categories →</button>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {displayCats.map((cat, i) => (
              <button key={cat.id || cat.slug} onClick={() => nav(`/workers?category=${cat.slug}`)}
                className="fh-card p-4 flex flex-col items-center gap-2 text-center group hover:border-brand-400 hover:-translate-y-1 hover:shadow-hover transition-all duration-200"
                style={{animation:`fadeUp .4s ${i*.04}s ease both`}}>
                <span className="text-3xl">{cat.emoji}</span>
                <span className="text-xs font-semibold text-[var(--ink)] group-hover:text-brand-500 transition-colors">{cat.name}</span>
                {cat.worker_count > 0 && <span className="text-[10px] text-[var(--ink3)]">{Number(cat.worker_count).toLocaleString()}</span>}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ──────────────────────────────── */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12"><p className="kicker">How it works</p><h2 className="s-title">From request to resolution</h2></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STEPS.map((s, i) => (
              <div key={s.n} className="fh-card p-6 relative overflow-hidden hover:border-brand-400 hover:shadow-hover transition-all duration-200" style={{animation:`fadeUp .4s ${i*.1}s ease both`}}>
                <span className="absolute top-3 right-4 font-display text-7xl font-black leading-none text-[var(--bdr)] select-none">{s.n}</span>
                <div className="w-11 h-11 rounded-2xl bg-primary-l flex items-center justify-center text-2xl mb-5 border border-brand-200 relative z-10">{s.icon}</div>
                <h3 className="font-semibold text-[var(--ink)] mb-2 relative z-10">{s.title}</h3>
                <p className="text-sm text-[var(--ink2)] leading-relaxed relative z-10">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── STATS BAND ────────────────────────────────── */}
      <section className="bg-brand-500">
        <div className="max-w-7xl mx-auto px-4 py-10">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-6 text-center">
            {[['50K+','Workers'],['2.4M','Jobs Done'],['180+','Countries'],['4.9★','Rating'],['98%','Satisfaction']].map(([v,l])=>(
              <div key={l}><div className="font-display text-3xl font-bold text-white">{v}</div><div className="text-sm text-white/60 mt-1">{l}</div></div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FEATURED GIGS ─────────────────────────────── */}
      {featured.length > 0 && (
        <section className="py-16 bg-[var(--bg)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between mb-10">
              <div><p className="kicker">Top rated</p><h2 className="s-title">Featured gigs</h2></div>
              <button onClick={() => nav('/workers')} className="btn btn-outline btn-sm hidden sm:inline-flex">View all →</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {featured.map((w, i) => <GigCard key={w.worker_id||w.id} worker={{...w,id:w.worker_id||w.id}} onBook={setBookTarget} delay={i*.06}/>)}
            </div>
          </div>
        </section>
      )}

      {/* ── TRUST ─────────────────────────────────────── */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12"><p className="kicker">Safety</p><h2 className="s-title">Built for peace of mind</h2></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {TRUST.map((t,i) => (
              <div key={t.title} className="fh-card p-6 hover:border-brand-400 hover:shadow-hover transition-all duration-200" style={{animation:`fadeUp .4s ${i*.08}s ease both`}}>
                <div className="text-3xl mb-4">{t.icon}</div>
                <h3 className="font-semibold text-[var(--ink)] mb-2">{t.title}</h3>
                <p className="text-sm text-[var(--ink2)] leading-relaxed">{t.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ───────────────────────────────────────── */}
      <section className="py-16 bg-[var(--bg)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl overflow-hidden relative" style={{background:'linear-gradient(135deg, #0A0F1E 0%, #1e1b4b 100%)'}}>
            <div className="absolute inset-0 hero-pattern opacity-50"/>
            <div className="relative text-center py-20 px-6">
              <h2 className="font-display text-4xl md:text-5xl font-bold text-white mb-4 tracking-tight">Ready to get started?</h2>
              <p className="text-lg text-white/60 mb-10 max-w-md mx-auto">Join millions of clients and skill providers on FixerHub.</p>
              <div className="flex gap-4 justify-center flex-wrap">
                <button onClick={() => nav('/workers')} className="btn btn-primary btn-xl rounded-2xl">Find a Provider</button>
                <button onClick={() => nav('/register?role=worker')} className="btn btn-xl rounded-2xl text-white border border-white/20 hover:bg-white/10 transition-colors">Become a Provider</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {bookTarget && <BookingModal worker={bookTarget} onClose={() => setBookTarget(null)}/>}
    </div>
  );
}
