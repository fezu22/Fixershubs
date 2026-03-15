// src/components/layout/Navbar.jsx
import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Avatar } from '@/components/ui';

export default function Navbar() {
  const { user, logout, isWorker } = useAuth();
  const { isDark, toggle }         = useTheme();
  const nav       = useNavigate();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropOpen,   setDropOpen]   = useState(false);
  const dropRef = useRef(null);
  const isHome = pathname === '/';

  useEffect(() => {
    const fn = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', fn, { passive:true });
    return () => window.removeEventListener('scroll', fn);
  }, []);
  useEffect(() => {
    const fn = (e) => { if (!dropRef.current?.contains(e.target)) setDropOpen(false); };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, []);
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const transparent = isHome && !scrolled;
  const bg = transparent ? 'bg-transparent' : 'bg-[var(--card)]/95 backdrop-blur-md shadow-card border-b border-[var(--bdr)]';

  const SunIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path strokeLinecap="round" d="M12 2v2m0 16v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M2 12h2m16 0h2M4.22 19.78l1.42-1.42m12.72-12.72 1.42-1.42"/></svg>;
  const MoonIcon = () => <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>;

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${bg}`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center h-16 gap-4">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 flex-shrink-0">
            <div className="w-8 h-8 bg-brand-500 rounded-[9px] flex items-center justify-center">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" viewBox="0 0 24 24">
                <path d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z"/>
              </svg>
            </div>
            <span className={`font-display font-bold text-[18px] ${transparent ? 'text-white' : 'text-[var(--ink)]'}`}>FixerHub</span>
          </Link>

          {/* Nav links */}
          <nav className="hidden md:flex items-center gap-0.5 flex-1">
            {[{to:'/workers',label:'Browse Gigs'},{to:'/categories',label:'Categories'},{to:'/how-it-works',label:'How It Works'}].map(l => (
              <Link key={l.to} to={l.to}
                className={`nav-link text-sm ${transparent ? 'text-white/80 hover:text-white hover:bg-white/10' : ''} ${pathname.startsWith(l.to) ? 'active' : ''}`}>
                {l.label}
              </Link>
            ))}
          </nav>

          {/* Right */}
          <div className="flex items-center gap-1.5 ml-auto">
            {/* Theme toggle */}
            <button onClick={toggle} className={`btn btn-ghost btn-sm p-2.5 rounded-xl ${transparent?'text-white/80 hover:text-white hover:bg-white/10':''}`}>
              {isDark ? <SunIcon/> : <MoonIcon/>}
            </button>

            {user ? (
              <>
                {/* Notifications */}
                <button className={`btn btn-ghost btn-sm p-2.5 rounded-xl relative ${transparent?'text-white/80 hover:bg-white/10':''}`}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                    <path strokeLinecap="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"/>
                  </svg>
                  <span className="absolute top-2 right-2 w-1.5 h-1.5 bg-brand-500 rounded-full"/>
                </button>

                {/* Role CTA */}
                {isWorker
                  ? <Link to="/dashboard" className="hidden sm:inline-flex btn btn-primary btn-sm">Dashboard</Link>
                  : <button onClick={() => nav('/post-job')} className="hidden sm:inline-flex btn btn-primary btn-sm">+ Post a Job</button>
                }

                {/* Profile dropdown */}
                <div ref={dropRef} className="relative">
                  <button onClick={() => setDropOpen(o => !o)}
                    className={`flex items-center gap-2 px-1.5 py-1 rounded-xl transition-colors ${transparent?'hover:bg-white/10':'hover:bg-[var(--bg)]'}`}>
                    <Avatar name={user.full_name} size={30}/>
                    <span className={`hidden sm:block text-sm font-medium truncate max-w-[70px] ${transparent?'text-white':'text-[var(--ink)]'}`}>
                      {user.full_name?.split(' ')[0]}
                    </span>
                    <svg className={`w-3.5 h-3.5 ${transparent?'text-white/60':'text-[var(--ink3)]'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
                    </svg>
                  </button>

                  {dropOpen && (
                    <div className="absolute right-0 top-full mt-2 w-56 fh-card shadow-hover animate-fade-in z-50 py-1">
                      <div className="px-4 py-3 border-b border-[var(--bdr)]">
                        <p className="text-sm font-semibold text-[var(--ink)]">{user.full_name}</p>
                        <p className="text-xs text-[var(--ink2)] truncate">{user.email}</p>
                        <div className="flex gap-1.5 mt-1.5">
                          <span className={`badge ${user.role==='worker'?'badge-amber':'badge-blue'}`}>{user.role}</span>
                          {user.is_id_verified && <span className="badge badge-green">✓ Verified</span>}
                        </div>
                      </div>
                      {(isWorker ? [
                        {to:'/dashboard',   icon:'📊',label:'Dashboard'},
                        {to:'/my-gigs',     icon:'🎯',label:'My Gigs'},
                        {to:'/orders',      icon:'📋',label:'Orders'},
                        {to:'/earnings',    icon:'💰',label:'Earnings'},
                        {to:'/messages',    icon:'💬',label:'Messages'},
                        {to:'/verify',      icon:'🔒',label:'ID Verification'},
                        {to:'/settings',    icon:'⚙️',label:'Settings'},
                      ] : [
                        {to:'/my-bookings', icon:'📋',label:'My Bookings'},
                        {to:'/messages',    icon:'💬',label:'Messages'},
                        {to:'/saved-gigs',  icon:'❤️',label:'Saved Gigs'},
                        {to:'/verify',      icon:'🔒',label:'ID Verification'},
                        {to:'/settings',    icon:'⚙️',label:'Settings'},
                      ]).map(item => (
                        <Link key={item.to} to={item.to} onClick={() => setDropOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--ink2)] hover:text-[var(--ink)] hover:bg-[var(--bg)] transition-colors">
                          <span className="text-base">{item.icon}</span>{item.label}
                        </Link>
                      ))}
                      <div className="border-t border-[var(--bdr)]">
                        <button onClick={async () => { await logout(); nav('/'); setDropOpen(false); }}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-[var(--danger)] hover:bg-[var(--danger-l)] transition-colors">
                          🚪 Sign out
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login"    className={`hidden sm:inline-flex btn btn-ghost btn-sm ${transparent?'text-white/80 hover:bg-white/10':''}`}>Sign In</Link>
                <Link to="/register" className={`btn btn-sm ${transparent?'btn-white':'btn-primary'}`}>Join Free</Link>
              </>
            )}

            {/* Mobile menu */}
            <button onClick={() => setMobileOpen(o => !o)} className={`md:hidden btn btn-ghost btn-sm p-2.5 rounded-xl ${transparent?'text-white/80':''}`}>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={mobileOpen?'M6 18L18 6M6 6l12 12':'M4 6h16M4 12h16M4 18h16'}/>
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {mobileOpen && (
          <div className="md:hidden pb-4 border-t border-[var(--bdr)] mt-2 animate-fade-in">
            {[{to:'/workers',label:'Browse Gigs'},{to:'/categories',label:'Categories'}].map(l => (
              <Link key={l.to} to={l.to} className="block px-4 py-3 text-sm text-[var(--ink2)] hover:text-[var(--ink)] hover:bg-[var(--bg)] rounded-xl">{l.label}</Link>
            ))}
            {!user && (
              <div className="flex gap-2 px-4 pt-2">
                <Link to="/login"    className="flex-1 text-center btn btn-ghost btn-sm">Sign In</Link>
                <Link to="/register" className="flex-1 text-center btn btn-primary btn-sm">Join Free</Link>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
