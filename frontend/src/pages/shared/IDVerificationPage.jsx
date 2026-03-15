// src/pages/shared/IDVerificationPage.jsx
import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { verifyAPI } from '@/services/api';
import { Btn, Input, toast } from '@/components/ui';

const ID_TYPES = [
  { id:'national_id', label:'National ID',      emoji:'🪪', pattern:/^[A-Z0-9]{8,20}$/i, placeholder:'e.g. 3740512345678' },
  { id:'passport',    label:'Passport',          emoji:'📘', pattern:/^[A-Z]{2}[0-9]{7}$/i, placeholder:'e.g. PK1234567' },
  { id:'driving_lic', label:"Driver's License",  emoji:'🚗', pattern:/^[A-Z0-9]{7,15}$/i, placeholder:'e.g. DL123456789' },
];

const STEPS = ['Choose ID type','Upload documents','Enter details','Selfie check','Verified!'];

function StepIndicator({ current }) {
  return (
    <div className="flex items-center gap-0 mb-10">
      {STEPS.map((label, i) => (
        <div key={i} className="flex items-center flex-1">
          <div className="flex flex-col items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${i < current ? 'bg-emerald-500 text-white' : i === current ? 'bg-brand-500 text-white shadow-glow' : 'bg-[var(--bdr)] text-[var(--ink3)]'}`}>
              {i < current ? '✓' : i + 1}
            </div>
            <span className={`text-[10px] mt-1.5 text-center max-w-[64px] leading-tight font-medium ${i === current ? 'text-brand-500' : 'text-[var(--ink3)]'}`}>{label}</span>
          </div>
          {i < STEPS.length - 1 && (
            <div className="flex-1 h-px mt-[-14px] mx-1" style={{background: i < current ? 'var(--success)' : 'var(--bdr)'}}/>
          )}
        </div>
      ))}
    </div>
  );
}

function UploadZone({ label, file, onFile, required }) {
  const ref = useRef(null);
  const [drag, setDrag] = useState(false);
  return (
    <div>
      <label className="fh-label">{label}{required && ' *'}</label>
      <div
        className={`rounded-2xl border-2 transition-all duration-200 cursor-pointer overflow-hidden ${drag ? 'border-brand-500 bg-primary-l' : file ? 'border-emerald-400 bg-[var(--success-l)]' : 'border-dashed border-[var(--bdr)] hover:border-brand-400'}`}
        style={{ height: 140 }}
        onClick={() => ref.current?.click()}
        onDragOver={e => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={e => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files[0]); }}>
        <input ref={ref} type="file" accept="image/*,.pdf" className="hidden" onChange={e => onFile(e.target.files[0])}/>
        {file ? (
          <div className="flex flex-col items-center justify-center h-full gap-2">
            <div className="text-3xl">✅</div>
            <div className="text-sm font-semibold text-emerald-600">{file.name}</div>
            <div className="text-xs text-emerald-500">Click to change</div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-2">
            <div className="w-10 h-10 rounded-xl bg-primary-l flex items-center justify-center">
              <svg className="w-5 h-5 text-brand-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"/></svg>
            </div>
            <div className="text-sm font-semibold text-brand-500">Upload {label}</div>
            <div className="text-xs text-[var(--ink3)]">JPG, PNG or PDF · Max 5MB</div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function IDVerificationPage() {
  const { user, updateUser } = useAuth();
  const nav = useNavigate();
  const [step,     setStep]     = useState(0);
  const [idType,   setIdType]   = useState(null);
  const [front,    setFront]    = useState(null);
  const [back,     setBack]     = useState(null);
  const [details,  setDetails]  = useState({ id_number:'', full_name: user?.full_name || '', dob:'', expiry:'' });
  const [selfie,   setSelfie]   = useState(null);
  const [numValid, setNumValid] = useState(null);
  const [loading,  setLoading]  = useState(false);
  const [done,     setDone]     = useState(false);

  if (user?.is_id_verified) {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center p-4">
        <div className="fh-card p-10 text-center max-w-md w-full">
          <div className="text-6xl mb-4">✅</div>
          <h1 className="font-display text-2xl font-bold text-[var(--ink)] mb-2">Already Verified</h1>
          <p className="text-sm text-[var(--ink2)] mb-6">Your identity has been verified. You have full access to FixerHub.</p>
          <Btn onClick={() => nav(-1)}>Go Back</Btn>
        </div>
      </div>
    );
  }

  const selectedType = ID_TYPES.find(t => t.id === idType);

  const validateNum = (val) => {
    if (!selectedType || !val) { setNumValid(null); return; }
    setNumValid(selectedType.pattern.test(val));
  };

  const handleSubmit = async () => {
    if (!front || !back || !selfie || numValid !== true) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('id_type',   idType);
      fd.append('id_number', details.id_number);
      fd.append('full_name', details.full_name);
      fd.append('dob',       details.dob);
      fd.append('expiry',    details.expiry);
      fd.append('front',     front);
      fd.append('back',      back);
      fd.append('selfie',    selfie);
      await verifyAPI.submit(fd);
      updateUser({ is_id_verified: true });
      setDone(true);
      setStep(4);
    } catch (err) {
      toast.error('Verification failed', err?.response?.data?.message || 'Please try again');
    } finally { setLoading(false); }
  };

  if (done) {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center p-4">
        <div className="fh-card p-10 text-center max-w-md w-full animate-scale-in">
          <div className="text-7xl mb-6 animate-bounce">🎉</div>
          <div className="w-20 h-20 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
          </div>
          <h1 className="font-display text-3xl font-bold text-[var(--ink)] mb-3">Identity Verified!</h1>
          <p className="text-sm text-[var(--ink2)] mb-2">Your ID has been verified successfully.</p>
          <p className="text-sm text-[var(--ink2)] mb-8">You now have the verified badge on your profile and can accept bookings.</p>
          <div className="flex gap-3 justify-center">
            <Btn variant="outline" onClick={() => nav('/')}>Back to Home</Btn>
            <Btn onClick={() => nav(user?.role === 'worker' ? '/dashboard' : '/my-bookings')}>Go to Dashboard</Btn>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-12 bg-[var(--bg)]">
      <div className="max-w-2xl mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-8 animate-fade-up">
          <p className="kicker">Security</p>
          <h1 className="s-title mb-2">Verify your identity</h1>
          <p className="text-sm text-[var(--ink2)]">Required for all clients and skill providers. Your data is encrypted.</p>
        </div>

        <div className="fh-card p-6 md:p-8">
          <StepIndicator current={step}/>

          {/* Step 0: Choose ID type */}
          {step === 0 && (
            <div className="animate-fade-in">
              <h2 className="text-base font-semibold text-[var(--ink)] mb-5">Select your ID type</h2>
              <div className="grid grid-cols-3 gap-4 mb-8">
                {ID_TYPES.map(t => (
                  <button key={t.id} onClick={() => setIdType(t.id)}
                    className={`fh-card p-4 flex flex-col items-center gap-2 text-center transition-all ${idType === t.id ? 'border-brand-500 bg-primary-l shadow-glow' : 'hover:border-brand-400'}`}>
                    <span className="text-3xl">{t.emoji}</span>
                    <span className="text-xs font-semibold text-[var(--ink)]">{t.label}</span>
                    {idType === t.id && <span className="w-4 h-4 rounded-full bg-brand-500 flex items-center justify-center text-white text-[9px] font-bold">✓</span>}
                  </button>
                ))}
              </div>
              <div className="flex justify-end">
                <Btn disabled={!idType} onClick={() => setStep(1)}>Continue →</Btn>
              </div>
            </div>
          )}

          {/* Step 1: Upload */}
          {step === 1 && (
            <div className="animate-fade-in">
              <h2 className="text-base font-semibold text-[var(--ink)] mb-5">Upload your {selectedType?.label}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
                <UploadZone label="Front side" file={front} onFile={setFront} required/>
                <UploadZone label="Back side"  file={back}  onFile={setBack}  required/>
              </div>
              <div className="flex justify-between">
                <Btn variant="ghost" onClick={() => setStep(0)}>← Back</Btn>
                <Btn disabled={!front || !back} onClick={() => setStep(2)}>Continue →</Btn>
              </div>
            </div>
          )}

          {/* Step 2: Details */}
          {step === 2 && (
            <div className="animate-fade-in">
              <h2 className="text-base font-semibold text-[var(--ink)] mb-5">Enter ID details</h2>

              {/* ID number with live validation */}
              <div className="mb-4">
                <label className="fh-label">{selectedType?.label} Number *</label>
                <div className="flex gap-2">
                  <input
                    className={`fh-input flex-1 ${numValid === false ? 'border-[var(--danger)]' : numValid === true ? 'border-emerald-400' : ''}`}
                    placeholder={selectedType?.placeholder}
                    value={details.id_number}
                    onChange={e => { setDetails(d => ({...d, id_number:e.target.value})); validateNum(e.target.value); }}/>
                  <div className={`flex items-center gap-1.5 px-3 rounded-xl border text-sm font-semibold whitespace-nowrap transition-all ${numValid === true ? 'border-emerald-400 bg-[var(--success-l)] text-emerald-600' : numValid === false ? 'border-[var(--danger)] bg-[var(--danger-l)] text-[var(--danger)]' : 'border-[var(--bdr)] text-[var(--ink3)]'}`}>
                    {numValid === true ? '✓ Valid' : numValid === false ? '✗ Invalid' : '— Format'}
                  </div>
                </div>
                {numValid === false && <p className="text-xs text-[var(--danger)] mt-1">Format: {selectedType?.placeholder}</p>}
              </div>

              <Input label="Full name (as on ID) *" placeholder="Ahmad Karimi" value={details.full_name}
                onChange={e => setDetails(d => ({...d, full_name:e.target.value}))} className="mb-4"/>

              <div className="grid grid-cols-2 gap-4 mb-8">
                <Input label="Date of birth *" type="date" value={details.dob}
                  onChange={e => setDetails(d => ({...d, dob:e.target.value}))}/>
                <Input label="Expiry date *" type="date" value={details.expiry}
                  onChange={e => setDetails(d => ({...d, expiry:e.target.value}))}/>
              </div>

              {/* Privacy notice */}
              <div className="flex items-start gap-3 p-4 rounded-xl bg-[var(--success-l)] border border-emerald-200 mb-8">
                <span className="text-xl flex-shrink-0">🔒</span>
                <div>
                  <p className="text-sm font-semibold text-emerald-700">Your data is protected</p>
                  <p className="text-xs text-emerald-600 mt-0.5">Encrypted with AES-256. Never shared with third parties. Used only for identity verification.</p>
                </div>
              </div>

              <div className="flex justify-between">
                <Btn variant="ghost" onClick={() => setStep(1)}>← Back</Btn>
                <Btn disabled={!details.full_name || !details.dob || numValid !== true} onClick={() => setStep(3)}>Continue →</Btn>
              </div>
            </div>
          )}

          {/* Step 3: Selfie */}
          {step === 3 && (
            <div className="animate-fade-in">
              <h2 className="text-base font-semibold text-[var(--ink)] mb-2">Take a selfie</h2>
              <p className="text-sm text-[var(--ink2)] mb-6">Hold your ID next to your face. Make sure both are clearly visible.</p>

              <UploadZone label="Selfie with ID" file={selfie} onFile={setSelfie} required/>

              <div className="grid grid-cols-2 gap-3 my-6">
                {['Good lighting','Face clearly visible','ID fully visible','No glasses/hat'].map(tip => (
                  <div key={tip} className="flex items-center gap-2 text-sm text-[var(--ink2)]">
                    <span className="w-4 h-4 rounded-full bg-brand-500 flex items-center justify-center text-white text-[9px] flex-shrink-0">✓</span>
                    {tip}
                  </div>
                ))}
              </div>

              <div className="flex justify-between">
                <Btn variant="ghost" onClick={() => setStep(2)}>← Back</Btn>
                <Btn disabled={!selfie || loading} loading={loading} onClick={handleSubmit}>Submit Verification</Btn>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
