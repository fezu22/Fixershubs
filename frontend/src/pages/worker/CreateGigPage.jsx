// src/pages/worker/CreateGigPage.jsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gigAPI } from '@/services/api';
import { Btn, Input, Textarea, Select, toast } from '@/components/ui';
import { GigThumbnailUploader } from '@/components/gigs/GigThumbnail';
import WorkerLayout from './WorkerLayout';

const CATEGORIES = [
  'Electrical','Plumbing','AC Repair','Cleaning','Painting',
  'Computer Repair','Phone Repair','Tutoring','Fitness Training',
  'Babysitting','Driving','Home Maintenance',
];

const FEATURE_SUGGESTIONS = {
  Electrical:       ['On-site inspection','Safety certificate','90-day warranty','Emergency call-out','Free materials quote'],
  Plumbing:         ['Leak detection','Free inspection','Same-day service','Parts sourcing','10-year workmanship warranty'],
  'AC Repair':      ['Full service','Gas refill included','Duct cleaning','All brands covered','Remote diagnostics'],
  Tutoring:         ['1-on-1 sessions','Progress reports','Study materials','Online or in-person','Exam preparation'],
  'Computer Repair':['Data backup','Virus removal','OS install','Same-day service','Hardware diagnostics'],
  Cleaning:         ['Own equipment','Eco products','Move-in/out','Deep clean','Regular schedule'],
};

const PKG_DEFAULTS = [
  { tier:'basic',    name:'Basic',    desc:'',price:'',hours:'1',features:[] },
  { tier:'standard', name:'Standard', desc:'',price:'',hours:'2',features:[] },
  { tier:'premium',  name:'Premium',  desc:'',price:'',hours:'4',features:[] },
];

export default function CreateGigPage() {
  const nav = useNavigate();
  const [step,        setStep]        = useState(0);
  const [loading,     setLoading]     = useState(false);
  const [thumbFile,   setThumbFile]   = useState(null);
  const [thumbPreview,setThumbPreview]= useState(null);
  const [form, setForm] = useState({
    title:'', category:'', description:'', tags:'',
    requirements:'', faq: [{ q:'', a:'' }],
  });
  const [pkgs, setPkgs] = useState(PKG_DEFAULTS.map(p => ({...p})));

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const suggestions = FEATURE_SUGGESTIONS[form.category] || [];

  const toggleFeature = (pkgIdx, feature) => {
    setPkgs(prev => prev.map((p, i) => {
      if (i !== pkgIdx) return p;
      const has = p.features.includes(feature);
      return { ...p, features: has ? p.features.filter(f => f !== feature) : [...p.features, feature] };
    }));
  };

  const updatePkg = (idx, k, v) => setPkgs(prev => prev.map((p, i) => i === idx ? { ...p, [k]: v } : p));

  const handleSubmit = async () => {
    if (!form.title || !form.category || !form.description) {
      toast.error('Missing fields', 'Please fill in title, category and description');
      return;
    }
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, typeof v === 'object' ? JSON.stringify(v) : v));
      fd.append('packages', JSON.stringify(pkgs));
      if (thumbFile) fd.append('thumbnail', thumbFile);
      await gigAPI.create(fd);
      toast.success('Gig created!', 'Your gig is now live on the marketplace.');
      nav('/my-gigs');
    } catch (err) {
      toast.error('Failed', err?.response?.data?.message || 'Could not create gig');
    } finally { setLoading(false); }
  };

  const STEPS_LABELS = ['Gig info', 'Packages', 'Gallery', 'Publish'];

  return (
    <WorkerLayout active="gigs">
      <div className="max-w-3xl">
        {/* Header */}
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Create a gig</h1>
          <p className="text-sm text-[var(--ink2)] mt-1">Fill in the details to publish your service on the marketplace</p>
        </div>

        {/* Progress */}
        <div className="flex gap-0 mb-8">
          {STEPS_LABELS.map((label, i) => (
            <div key={i} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-shrink-0">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 cursor-pointer ${i < step ? 'bg-emerald-500 text-white' : i === step ? 'bg-brand-500 text-white' : 'bg-[var(--bdr)] text-[var(--ink3)]'}`}
                  onClick={() => i < step && setStep(i)}>
                  {i < step ? '✓' : i + 1}
                </div>
                <span className={`text-[10px] mt-1 font-medium ${i === step ? 'text-brand-500' : 'text-[var(--ink3)]'}`}>{label}</span>
              </div>
              {i < STEPS_LABELS.length - 1 && <div className="flex-1 h-px mt-[-14px] mx-1" style={{background: i < step ? 'var(--success)' : 'var(--bdr)'}}/>}
            </div>
          ))}
        </div>

        {/* Step 0: Gig Info */}
        {step === 0 && (
          <div className="space-y-5 animate-fade-in">
            <Input label="Gig title *" placeholder="e.g. I will fix your home electrical wiring professionally" value={form.title} onChange={e => set('title', e.target.value)}
              hint="Be specific and use keywords clients search for"/>

            <Select label="Category *" value={form.category} onChange={e => set('category', e.target.value)}>
              <option value="">Select a category</option>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </Select>

            <Textarea label="Description *" rows={6}
              placeholder="Describe your service in detail. What do you offer? What experience do you have? What should clients expect?"
              value={form.description} onChange={e => set('description', e.target.value)}/>

            <Input label="Tags (comma separated)" placeholder="e.g. wiring, panel upgrade, smart home, electrician"
              value={form.tags} onChange={e => set('tags', e.target.value)}/>

            <Textarea label="Requirements from client" rows={3}
              placeholder="What do you need from the client before starting? e.g. Location address, photos of the issue, access to the property"
              value={form.requirements} onChange={e => set('requirements', e.target.value)}/>

            {/* FAQ */}
            <div>
              <label className="fh-label">FAQ (optional)</label>
              {form.faq.map((item, i) => (
                <div key={i} className="fh-card p-4 mb-3">
                  <Input placeholder={`Question ${i+1}`} value={item.q}
                    onChange={e => set('faq', form.faq.map((f,j) => j===i ? {...f,q:e.target.value} : f))}
                    className="mb-2"/>
                  <Textarea rows={2} placeholder="Answer" value={item.a}
                    onChange={e => set('faq', form.faq.map((f,j) => j===i ? {...f,a:e.target.value} : f))}/>
                </div>
              ))}
              <button onClick={() => set('faq', [...form.faq, {q:'',a:''}])}
                className="text-xs text-brand-500 font-medium hover:underline mt-1">+ Add question</button>
            </div>

            <div className="flex justify-end pt-2">
              <Btn onClick={() => { if (!form.title || !form.category || !form.description) { toast.error('Required fields', 'Please fill title, category and description'); return; } setStep(1); }}>Next: Packages →</Btn>
            </div>
          </div>
        )}

        {/* Step 1: Packages */}
        {step === 1 && (
          <div className="animate-fade-in">
            <p className="text-sm text-[var(--ink2)] mb-6">Create up to 3 service packages. Clients choose which package fits their needs.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
              {pkgs.map((pkg, i) => (
                <div key={pkg.tier} className={`fh-card p-4 border-2 ${i===0?'border-gray-200':i===1?'border-brand-300':'border-amber-300'}`}>
                  <div className={`text-xs font-black uppercase tracking-widest mb-3 ${i===0?'text-gray-500':i===1?'text-brand-500':'text-amber-500'}`}>{pkg.name}</div>

                  <Input placeholder="Package name" value={pkg.name}
                    onChange={e => updatePkg(i,'name',e.target.value)} className="mb-2"/>
                  <Textarea rows={2} placeholder="What's included?"
                    value={pkg.desc} onChange={e => updatePkg(i,'desc',e.target.value)} className="mb-2"/>
                  <div className="flex gap-2 mb-3">
                    <Input placeholder="Price $" value={pkg.price} onChange={e => updatePkg(i,'price',e.target.value)} className="flex-1"/>
                    <Input placeholder="Hours" value={pkg.hours} onChange={e => updatePkg(i,'hours',e.target.value)} className="w-20"/>
                  </div>

                  {/* Features checklist */}
                  {suggestions.length > 0 && (
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-widest text-[var(--ink3)] mb-2">Features</div>
                      <div className="space-y-1.5">
                        {suggestions.map(feat => (
                          <label key={feat} className="flex items-center gap-2 cursor-pointer group">
                            <div className={`w-4 h-4 rounded flex-shrink-0 flex items-center justify-center border transition-all ${pkg.features.includes(feat) ? 'bg-brand-500 border-brand-500' : 'border-[var(--bdr)]'}`}
                              onClick={() => toggleFeature(i, feat)}>
                              {pkg.features.includes(feat) && <svg className="w-2.5 h-2.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" d="M5 13l4 4L19 7"/></svg>}
                            </div>
                            <span className="text-xs text-[var(--ink2)] group-hover:text-[var(--ink)]">{feat}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <Btn variant="ghost" onClick={() => setStep(0)}>← Back</Btn>
              <Btn onClick={() => setStep(2)}>Next: Gallery →</Btn>
            </div>
          </div>
        )}

        {/* Step 2: Thumbnail */}
        {step === 2 && (
          <div className="animate-fade-in">
            <p className="text-sm text-[var(--ink2)] mb-6">Upload a professional thumbnail. This is the first thing clients see. Great thumbnails get 3× more orders.</p>
            <GigThumbnailUploader
              value={thumbPreview}
              onChange={(file, preview) => { setThumbFile(file); setThumbPreview(preview); }}
              className="mb-4"/>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
              {[['1280×720','Best size'],['High contrast','Stands out'],['Clear text','Easy to read'],['No stock photos','Be original']].map(([t,s]) => (
                <div key={t} className="fh-card p-3 text-center">
                  <div className="text-sm font-semibold text-brand-500">{t}</div>
                  <div className="text-[10px] text-[var(--ink3)] mt-0.5">{s}</div>
                </div>
              ))}
            </div>
            <div className="flex justify-between">
              <Btn variant="ghost" onClick={() => setStep(1)}>← Back</Btn>
              <Btn onClick={() => setStep(3)}>Next: Review →</Btn>
            </div>
          </div>
        )}

        {/* Step 3: Review & Publish */}
        {step === 3 && (
          <div className="animate-fade-in space-y-4">
            <div className="fh-card p-5">
              <h3 className="font-semibold text-[var(--ink)] mb-3">Gig summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex gap-2"><span className="text-[var(--ink3)] w-24">Title</span><span className="text-[var(--ink)] font-medium">{form.title}</span></div>
                <div className="flex gap-2"><span className="text-[var(--ink3)] w-24">Category</span><span className="text-[var(--ink)]">{form.category}</span></div>
                <div className="flex gap-2"><span className="text-[var(--ink3)] w-24">Packages</span><span className="text-[var(--ink)]">{pkgs.filter(p=>p.price).length} package{pkgs.filter(p=>p.price).length!==1?'s':''} defined</span></div>
                <div className="flex gap-2"><span className="text-[var(--ink3)] w-24">Thumbnail</span><span className="text-[var(--ink)]">{thumbFile ? '✅ Custom uploaded' : '🎨 Auto-generated'}</span></div>
              </div>
            </div>

            <div className="flex items-start gap-3 p-4 rounded-xl bg-primary-l border border-brand-200">
              <span className="text-xl">✨</span>
              <p className="text-sm text-[var(--ink2)]">Your gig will be reviewed and go live within a few minutes. Clients can then find and book your service.</p>
            </div>

            <div className="flex justify-between pt-2">
              <Btn variant="ghost" onClick={() => setStep(2)}>← Back</Btn>
              <Btn loading={loading} onClick={handleSubmit}>🚀 Publish Gig</Btn>
            </div>
          </div>
        )}
      </div>
    </WorkerLayout>
  );
}
