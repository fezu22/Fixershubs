// src/pages/SettingsPage.jsx
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Avatar, Btn } from '@/components/ui';
export default function SettingsPage() {
  const { user, logout } = useAuth();
  const { theme, setLight, setDark, setAuto } = useTheme();
  return (
    <div className="pt-24 max-w-2xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl font-bold text-[var(--ink)] mb-6">Settings</h1>
      <div className="fh-card p-6 mb-4">
        <h2 className="font-semibold text-[var(--ink)] mb-4">Appearance</h2>
        <div className="flex gap-3">
          {[['light','☀️ Light',setLight],['dark','🌙 Dark',setDark],['auto','⚙️ System',setAuto]].map(([t,l,fn])=>(
            <button key={t} onClick={fn} className={`flex-1 py-3 rounded-xl text-sm font-semibold border-2 transition-all ${theme===t?'border-brand-500 bg-primary-l text-brand-600':'border-[var(--bdr)] text-[var(--ink2)]'}`}>{l}</button>
          ))}
        </div>
      </div>
      <div className="fh-card p-6 mb-4">
        <h2 className="font-semibold text-[var(--ink)] mb-4">Account</h2>
        <div className="flex items-center gap-3 mb-4">
          <Avatar name={user?.full_name} size={48}/>
          <div><div className="font-semibold text-[var(--ink)]">{user?.full_name}</div><div className="text-sm text-[var(--ink2)]">{user?.email}</div></div>
        </div>
        <Btn variant="danger" onClick={logout}>Sign out</Btn>
      </div>
    </div>
  );
}
