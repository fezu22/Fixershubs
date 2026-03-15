// src/components/gigs/GigCard.jsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import GigThumbnail from './GigThumbnail';
import { Stars } from '@/components/ui';

const INI = (n='') => n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
const AVAIL = { available:{dot:'bg-emerald-400',txt:'Available'},busy:{dot:'bg-amber-400',txt:'Busy'},offline:{dot:'bg-gray-300',txt:'Offline'} };

export default function GigCard({ worker, onBook, delay=0 }) {
  const [hov, setHov] = useState(false);
  const [saved,setSaved] = useState(false);
  const {
    id, full_name, city, hourly_rate,
    avg_rating=0, total_reviews=0, jobs_completed=0,
    availability_status='offline', verified_badge, is_featured,
    categories=[], experience_years=0, thumbnail_url,
  } = worker;

  const cat  = categories[0]?.toLowerCase().replace(/ /g,'-') || 'electrical';
  const av   = AVAIL[availability_status] || AVAIL.offline;

  return (
    <article
      className="fh-card flex flex-col overflow-hidden"
      style={{ animation:`fadeUp .4s ${delay}s ease both`, transform:hov?'translateY(-4px)':undefined, borderColor:hov?'var(--primary)':undefined, boxShadow:hov?'0 8px 30px rgba(79,70,229,.14)':undefined, transition:'all .2s ease', cursor:'pointer' }}
      onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}>

      {/* Thumbnail */}
      <div className="relative">
        <GigThumbnail categorySlug={cat} categoryName={categories[0]} imageUrl={thumbnail_url} height={160}/>
        {/* Save */}
        <button onClick={e=>{e.stopPropagation();setSaved(s=>!s)}}
          className="absolute top-2 right-2 z-10 w-7 h-7 rounded-full flex items-center justify-center transition-all"
          style={{background:'rgba(255,255,255,.92)'}}>
          <svg className="w-3.5 h-3.5" fill={saved?'#EF4444':'none'} stroke={saved?'#EF4444':'#374151'} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/>
          </svg>
        </button>
        {/* Featured */}
        {is_featured && <div className="absolute top-2 left-2 z-10 text-[9px] font-black px-1.5 py-0.5 rounded" style={{background:'rgba(245,158,11,.9)',color:'#fff'}}>⭐ Featured</div>}
        {/* Avail */}
        <div className="absolute bottom-2 left-2 z-10 flex items-center gap-1">
          <span className={`w-1.5 h-1.5 rounded-full ${av.dot}`} style={availability_status==='available'?{animation:'pulseDot 2s infinite'}:{}}/>
          <span className="text-[9px] font-semibold text-white" style={{textShadow:'0 1px 3px rgba(0,0,0,.8)'}}>{av.txt}</span>
        </div>
      </div>

      {/* Body */}
      <div className="p-3 flex-1 flex flex-col">
        {/* Seller */}
        <div className="flex items-center gap-1.5 mb-2">
          <div className="w-5 h-5 rounded-full bg-brand-500 flex items-center justify-center text-white text-[8px] font-bold flex-shrink-0">{INI(full_name)}</div>
          <span className="text-[11px] text-[var(--ink2)] truncate flex-1">{full_name?.split(' ')[0]}</span>
          {verified_badge && <svg className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" viewBox="0 0 24 24" fill="currentColor"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>}
          {city && <span className="text-[9px] text-[var(--ink3)]">{city}</span>}
        </div>
        {/* Tags */}
        <div className="flex gap-1 flex-wrap mb-2">
          {categories.slice(0,1).map((c,i)=><span key={i} className="badge badge-blue">{c}</span>)}
          {experience_years>0 && <span className="badge badge-purple">{experience_years}y exp</span>}
        </div>
        {/* Rating */}
        <div className="flex items-center gap-1.5 mt-auto mb-2.5">
          <Stars rating={avg_rating} size={12}/>
          <span className="text-xs font-semibold text-[var(--ink)]">{Number(avg_rating).toFixed(1)}</span>
          <span className="text-[10px] text-[var(--ink3)]">({total_reviews})</span>
          <span className="w-px h-3 bg-[var(--bdr)]"/>
          <span className="text-[10px] text-[var(--ink2)]">{jobs_completed} jobs</span>
        </div>
        {/* Price + CTA */}
        <div className="flex items-center justify-between pt-2.5 border-t border-[var(--bdr)]">
          <div>
            <div className="text-[9px] text-[var(--ink3)] uppercase tracking-wide">Starting at</div>
            <div className="font-display text-[17px] font-bold text-[var(--ink)]">${hourly_rate}<span className="text-[11px] font-normal text-[var(--ink2)]">/hr</span></div>
          </div>
          <div className="flex gap-1.5">
            <Link to={`/workers/${id}`} onClick={e=>e.stopPropagation()} className="btn btn-ghost btn-sm rounded-lg border border-[var(--bdr)] text-[11px] px-2.5 py-1.5">View</Link>
            <button onClick={e=>{e.stopPropagation();onBook?.(worker)}} className="btn btn-primary btn-sm rounded-lg text-[11px] px-3 py-1.5">Book</button>
          </div>
        </div>
      </div>
    </article>
  );
}
