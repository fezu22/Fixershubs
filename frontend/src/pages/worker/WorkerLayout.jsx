// src/pages/worker/WorkerLayout.jsx
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Avatar } from '@/components/ui';

const NAV = [
  { id:'dashboard', to:'/dashboard',  icon:'📊', label:'Dashboard'   },
  { id:'gigs',      to:'/my-gigs',    icon:'🎯', label:'My Gigs'     },
  { id:'orders',    to:'/orders',     icon:'📋', label:'Orders',      badge:'3' },
  { id:'earnings',  to:'/earnings',   icon:'💰', label:'Earnings'    },
  { id:'messages',  to:'/messages',   icon:'💬', label:'Messages'    },
  { id:'analytics', to:'/analytics',  icon:'📈', label:'Analytics'   },
  { id:'verify',    to:'/verify',     icon:'🔒', label:'ID Verify'   },
  { id:'settings',  to:'/settings',   icon:'⚙️', label:'Settings'   },
];

export default function WorkerLayout({ children, active }) {
  const { user } = useAuth();
  return (
    <div className="pt-16 min-h-screen flex bg-[var(--bg)]">
      {/* Sidebar */}
      <aside className="w-56 border-r border-[var(--bdr)] bg-[var(--card)] flex-shrink-0 hidden md:flex flex-col">
        {/* Profile */}
        <div className="p-4 border-b border-[var(--bdr)]">
          <div className="flex items-center gap-3">
            <Avatar name={user?.full_name} size={40}/>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-[var(--ink)] truncate">{user?.full_name}</div>
              <div className="text-[10px] text-[var(--ink3)]">Skill provider</div>
            </div>
          </div>
          <div className="flex gap-1.5 mt-2.5">
            <span className="badge badge-amber">Provider</span>
            {user?.is_id_verified && <span className="badge badge-green">✓ Verified</span>}
          </div>
        </div>
        {/* Nav */}
        <nav className="flex-1 p-3 space-y-0.5">
          {NAV.map(item => (
            <Link key={item.id} to={item.to}
              className={`s-item text-sm ${active===item.id ? 'active' : ''}`}>
              <span className="text-base w-5 flex-shrink-0">{item.icon}</span>
              <span className="flex-1">{item.label}</span>
              {item.badge && (
                <span className="ml-auto min-w-[18px] h-[18px] flex items-center justify-center rounded-full bg-brand-500 text-white text-[9px] font-bold px-1">
                  {item.badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
        {/* Create gig CTA */}
        <div className="p-3 border-t border-[var(--bdr)]">
          <Link to="/gigs/create" className="btn btn-primary btn-sm w-full justify-center">+ Create Gig</Link>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0 p-5 md:p-7 max-w-5xl">
        {children}
      </main>
    </div>
  );
}
