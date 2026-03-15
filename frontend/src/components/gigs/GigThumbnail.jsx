// src/components/gigs/GigThumbnail.jsx
import { useRef, useState } from 'react';

// ── Category banner designs ──────────────────────────────
const DESIGNS = {
  electrical: () => (
    <div className="w-full h-full th-elec relative overflow-hidden flex items-center justify-center">
      <div className="absolute inset-0 opacity-[.07]" style={{backgroundImage:'linear-gradient(rgba(245,158,11,.9) 1px,transparent 1px),linear-gradient(90deg,rgba(245,158,11,.9) 1px,transparent 1px)',backgroundSize:'18px 18px'}}/>
      <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-20 h-20 opacity-20 text-amber-400" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z"/></svg>
      <div className="absolute top-2 left-2 z-10 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded" style={{background:'#F59E0B',color:'#000'}}>Electrical</div>
      <div className="z-10 text-center">
        <div className="font-display text-amber-400 text-[22px] font-black uppercase leading-none">HOME WIRING</div>
        <div className="text-white font-semibold text-[13px] mt-1 leading-tight">& Smart Panel Upgrade</div>
      </div>
      <div className="absolute bottom-2 right-2 z-10 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-semibold text-white" style={{background:'rgba(255,255,255,.12)',border:'1px solid rgba(255,255,255,.18)'}}>✓ ID Verified</div>
    </div>
  ),
  plumbing: () => (
    <div className="w-full h-full th-plumb relative overflow-hidden flex items-center justify-center">
      <svg className="absolute right-2 top-1/2 -translate-y-1/2 w-20 h-20 opacity-10 text-white" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path d="M3 9a2 2 0 012-2h14a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9zM8 9V7a4 4 0 018 0v2"/></svg>
      <div className="absolute top-2 left-2 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded z-10" style={{background:'#22D3EE',color:'#000'}}>Plumbing</div>
      <div className="z-10 text-center">
        <div className="text-sky-300 text-[10px] font-bold uppercase tracking-[2px] mb-1">Professional</div>
        <div className="font-display text-white text-[18px] font-black uppercase leading-tight">PIPE REPAIR<br/>&amp; INSTALLATION</div>
      </div>
    </div>
  ),
  'ac-repair': () => (
    <div className="w-full h-full th-ac relative overflow-hidden flex items-center justify-center">
      <div className="z-10 text-center">
        <div className="text-cyan-300 text-[10px] font-bold uppercase tracking-[2px] mb-1.5">AC Repair &amp; Service</div>
        <div className="font-display text-white text-[20px] font-black uppercase leading-none">ALL BRANDS<br/>COVERED</div>
      </div>
      <div className="absolute bottom-2 left-2 right-2 z-10 flex gap-1 flex-wrap">
        {['✓ Service','✓ Gas Refill','✓ Install','✓ Duct Clean'].map(t => (
          <span key={t} className="text-[8px] font-semibold text-white px-1.5 py-0.5 rounded" style={{background:'rgba(255,255,255,.1)',border:'1px solid rgba(255,255,255,.15)'}}>{t}</span>
        ))}
      </div>
    </div>
  ),
  tutoring: () => (
    <div className="w-full h-full th-tutor relative overflow-hidden flex items-center justify-center">
      <svg className="absolute left-2 top-1/2 -translate-y-1/2 w-16 h-16 opacity-10 text-white" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>
      <div className="absolute top-2 right-2 text-[9px] font-black px-2 py-0.5 rounded z-10" style={{background:'#10B981',color:'#fff'}}>100% Pass Rate</div>
      <div className="z-10 text-center">
        <div className="text-emerald-300 text-[10px] font-bold uppercase tracking-[2px] mb-1">Expert Tutor</div>
        <div className="font-display text-white text-[16px] font-black uppercase leading-tight">O &amp; A LEVEL<br/>MATH · SCIENCE</div>
      </div>
      <div className="absolute bottom-2 left-2 right-2 z-10 flex gap-1">
        {['5★ Rated','Online','94 Students'].map(t => (
          <span key={t} className="text-[8px] font-semibold text-white px-1.5 py-0.5 rounded" style={{background:'rgba(0,0,0,.3)',border:'1px solid rgba(255,255,255,.1)'}}>{t}</span>
        ))}
      </div>
    </div>
  ),
  cleaning: () => (
    <div className="w-full h-full th-clean relative overflow-hidden flex items-center justify-center">
      <div className="z-10 text-center">
        <div className="font-display text-[28px] font-black text-purple-300 uppercase leading-none">DEEP CLEAN</div>
        <div className="text-white font-semibold text-[13px] mt-1">Professional</div>
        <div className="text-purple-300 text-[10px] uppercase tracking-[2px] mt-0.5">Home Cleaning Services</div>
      </div>
    </div>
  ),
  'computer-repair': () => (
    <div className="w-full h-full th-comp relative overflow-hidden flex items-center justify-center">
      <div className="absolute left-2 top-1/2 -translate-y-1/2 opacity-10 font-mono text-[8px] leading-[1.8] text-green-400 z-0">{`<fix />\ndata.recover()\nrm -rf virus\ninstall --fast`}</div>
      <div className="absolute top-2 right-2 text-[9px] font-black px-2 py-0.5 rounded z-10" style={{background:'#4ADE80',color:'#000'}}>Same Day</div>
      <div className="z-10 text-center">
        <div className="text-green-400 text-[10px] font-bold uppercase tracking-[2px] mb-1">Tech Expert</div>
        <div className="font-display text-white text-[18px] font-black uppercase leading-tight">LAPTOP &amp;<br/>PC REPAIR</div>
      </div>
    </div>
  ),
  painting: () => (
    <div className="w-full h-full th-paint relative overflow-hidden flex items-center justify-center">
      <div className="absolute top-2 left-2 text-[9px] font-black px-2 py-0.5 rounded z-10" style={{background:'#FCA5A5',color:'#7F1D1D'}}>Interior &amp; Exterior</div>
      <div className="z-10 text-center">
        <div className="font-display text-[26px] font-black text-white uppercase leading-none">PAINTING</div>
        <div className="text-red-200 text-[13px] font-bold mt-1">&amp; Decorating Expert</div>
      </div>
    </div>
  ),
  'fitness-training': () => (
    <div className="w-full h-full th-fit relative overflow-hidden flex items-center justify-center">
      <div className="z-10 text-center">
        <div className="text-amber-200 text-[10px] font-bold uppercase tracking-[2px] mb-1">Certified Trainer</div>
        <div className="font-display text-white text-[18px] font-black uppercase leading-tight">FITNESS<br/>&amp; WELLNESS</div>
      </div>
      <div className="absolute bottom-2 left-2 z-10">
        <span className="text-[9px] font-semibold text-amber-200 px-2 py-0.5 rounded-full" style={{background:'rgba(0,0,0,.3)',border:'1px solid rgba(255,255,255,.15)'}}>Weight Loss · Yoga · Strength</span>
      </div>
    </div>
  ),
  'phone-repair': () => (
    <div className="w-full h-full th-phone relative overflow-hidden flex items-center justify-center">
      <div className="absolute top-2 left-2 text-[9px] font-black px-2 py-0.5 rounded z-10" style={{background:'#818CF8',color:'#fff'}}>All Models</div>
      <div className="z-10 text-center">
        <div className="text-indigo-300 text-[10px] font-bold uppercase tracking-[2px] mb-1">Mobile Expert</div>
        <div className="font-display text-white text-[18px] font-black uppercase leading-tight">PHONE &amp;<br/>TABLET REPAIR</div>
      </div>
    </div>
  ),
  babysitting: () => (
    <div className="w-full h-full th-baby relative overflow-hidden flex items-center justify-center">
      <div className="z-10 text-center">
        <div className="text-pink-200 text-[10px] font-bold uppercase tracking-[2px] mb-1">Trusted Caregiver</div>
        <div className="font-display text-white text-[18px] font-black uppercase leading-tight">CHILDCARE &amp;<br/>BABYSITTING</div>
      </div>
    </div>
  ),
  driving: () => (
    <div className="w-full h-full th-drive relative overflow-hidden flex items-center justify-center">
      <div className="z-10 text-center">
        <div className="text-blue-300 text-[10px] font-bold uppercase tracking-[2px] mb-1">Professional Driver</div>
        <div className="font-display text-white text-[18px] font-black uppercase leading-tight">DRIVING<br/>SERVICES</div>
      </div>
    </div>
  ),
  'home-maintenance': () => (
    <div className="w-full h-full th-home relative overflow-hidden flex items-center justify-center">
      <div className="z-10 text-center">
        <div className="text-gray-400 text-[10px] font-bold uppercase tracking-[2px] mb-1">Handyman</div>
        <div className="font-display text-white text-[18px] font-black uppercase leading-tight">HOME<br/>MAINTENANCE</div>
      </div>
    </div>
  ),
};

const DEFAULT = (name) => () => (
  <div className="w-full h-full th-elec relative overflow-hidden flex items-center justify-center">
    <div className="font-display text-white text-[18px] font-black uppercase text-center z-10">{name || 'SERVICE'}</div>
  </div>
);

export default function GigThumbnail({ categorySlug, categoryName, imageUrl, height = 160 }) {
  if (imageUrl) {
    return (
      <div style={{ height }} className="relative overflow-hidden bg-gray-100">
        <img src={imageUrl} alt={categoryName} className="w-full h-full object-cover"/>
      </div>
    );
  }
  const Design = DESIGNS[categorySlug] || DEFAULT(categoryName);
  return <div style={{ height }} className="relative overflow-hidden"><Design/></div>;
}

export function GigThumbnailUploader({ value, onChange, className='' }) {
  const [preview, setPreview] = useState(value || null);
  const [dragging, setDragging] = useState(false);
  const ref = useRef(null);

  const handle = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (e) => { setPreview(e.target.result); onChange?.(file, e.target.result); };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border-2 cursor-pointer transition-all duration-200 ${dragging ? 'border-brand-500 bg-brand-50' : 'border-dashed border-[var(--bdr)] hover:border-brand-400'} ${className}`}
      style={{ height: 180 }}
      onClick={() => ref.current?.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => { e.preventDefault(); setDragging(false); handle(e.dataTransfer.files[0]); }}>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={e => handle(e.target.files[0])}/>
      {preview ? (
        <>
          <img src={preview} alt="Thumbnail" className="w-full h-full object-cover"/>
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
            <span className="text-white font-semibold text-sm">Change image</span>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center justify-center h-full gap-3 p-4">
          <div className="w-12 h-12 rounded-2xl bg-primary-l flex items-center justify-center">
            <svg className="w-6 h-6 text-brand-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/>
            </svg>
          </div>
          <div className="text-center">
            <div className="text-sm font-semibold text-brand-500">Upload gig thumbnail</div>
            <div className="text-xs text-[var(--ink3)] mt-1">1280 × 720 recommended · JPG or PNG</div>
          </div>
        </div>
      )}
    </div>
  );
}
