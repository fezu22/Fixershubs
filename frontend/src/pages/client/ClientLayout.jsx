// src/pages/client/ClientLayout.jsx
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Avatar } from '@/components/ui';

const NAV = [
  { id:'overview',   to:'/my-dashboard', icon:'🏠', label:'Overview'    },
  { id:'bookings',   to:'/my-bookings',  icon:'📋', label:'My Bookings' },
  { id:'messages',   to:'/messages',     icon:'💬', label:'Messages', badge:'2' },
  { id:'saved',      to:'/saved-gigs',   icon:'❤️', label:'Saved Gigs' },
  { id:'reviews',    to:'/my-reviews',   icon:'⭐', label:'My Reviews'  },
  { id:'verify',     to:'/verify',       icon:'🔒', label:'ID Verify'   },
  { id:'settings',   to:'/settings',     icon:'⚙️', label:'Settings'   },
];

export default function ClientLayout({ children, active }) {
  const { user } = useAuth();
  return (
    <div className="pt-16 min-h-screen flex bg-[var(--bg)]">
      <aside className="w-56 border-r border-[var(--bdr)] bg-[var(--card)] flex-shrink-0 hidden md:flex flex-col">
        {/* Profile */}
        <div className="p-4 border-b border-[var(--bdr)]">
          <div className="flex items-center gap-3">
            <Avatar name={user?.full_name} size={40}/>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-[var(--ink)] truncate">{user?.full_name}</div>
              <div className="text-[10px] text-[var(--ink3)]">Client account</div>
            </div>
          </div>
          <div className="flex gap-1.5 mt-2.5">
            <span className="badge badge-blue">Client</span>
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
        {/* Post job CTA */}
        <div className="p-3 border-t border-[var(--bdr)]">
          <Link to="/post-job" className="btn btn-primary btn-sm w-full justify-center">+ Post a Job</Link>
        </div>
      </aside>
      <main className="flex-1 min-w-0 p-5 md:p-7 max-w-5xl">{children}</main>
    </div>
  );
}
