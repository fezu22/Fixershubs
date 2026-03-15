// src/pages/MapPage.jsx
import { useState, useEffect, useCallback } from 'react';
import WorkerMap from '@/components/map/WorkerMap';
import { Btn } from '@/components/ui';

export default function MapPage() {
  const [workers,     setWorkers]     = useState([]);
  const [instantJobs, setInstantJobs] = useState([]);
  const [userLoc,     setUserLoc]     = useState(null);
  const [loading,     setLoading]     = useState(false);
  const [bounds,      setBounds]      = useState(null);
  const [filters,     setFilters]     = useState({ category:'', max_rate:'', status:'available' });
  const [cats,        setCats]        = useState([]);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetch('/api/categories').then(r=>r.json()).then(d => setCats(d.data||[])).catch(()=>{});
    // Get user GPS
    navigator.geolocation?.getCurrentPosition(
      pos => setUserLoc({ lat:pos.coords.latitude, lng:pos.coords.longitude }),
      ()  => setUserLoc({ lat:30.3753, lng:69.3451 }) // Default Pakistan
    );
  }, []);

  const fetchWorkers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        sw_lat: bounds?.sw_lat ?? (userLoc?.lat ? userLoc.lat - 0.1 : 30.28),
        sw_lng: bounds?.sw_lng ?? (userLoc?.lng ? userLoc.lng - 0.1 : 69.28),
        ne_lat: bounds?.ne_lat ?? (userLoc?.lat ? userLoc.lat + 0.1 : 30.47),
        ne_lng: bounds?.ne_lng ?? (userLoc?.lng ? userLoc.lng + 0.1 : 69.47),
        ...(filters.category ? { category:filters.category } : {}),
        ...(filters.max_rate  ? { max_rate:filters.max_rate  } : {}),
      });
      const res  = await fetch(`/api/map/workers?${params}`);
      const data = await res.json();
      setWorkers(data.data || []);
    } catch {}
    finally { setLoading(false); }
  }, [bounds, userLoc, filters]);

  useEffect(() => { if (userLoc) fetchWorkers(); }, [userLoc, filters]);

  return (
    <div className="pt-16 h-screen flex flex-col">
      {/* Toolbar */}
      <div className="bg-[var(--card)] border-b border-[var(--bdr)] px-4 py-3 flex items-center gap-3 flex-shrink-0">
        <div>
          <h1 className="font-display font-bold text-[var(--ink)] text-base">Find workers near you</h1>
          <p className="text-[10px] text-[var(--ink3)]">{workers.length} available now</p>
        </div>

        {/* Category filter */}
        <select value={filters.category} onChange={e => setFilters(f => ({...f, category:e.target.value}))}
          className="fh-select text-xs w-36 ml-auto">
          <option value="">All categories</option>
          {cats.map(c => <option key={c._id} value={c._id}>{c.emoji} {c.name}</option>)}
        </select>

        {/* Budget filter */}
        <select value={filters.max_rate} onChange={e => setFilters(f => ({...f, max_rate:e.target.value}))}
          className="fh-select text-xs w-28">
          <option value="">Any price</option>
          <option value="20">Under $20/hr</option>
          <option value="40">Under $40/hr</option>
          <option value="60">Under $60/hr</option>
          <option value="100">Under $100/hr</option>
        </select>

        <Btn onClick={fetchWorkers} size="sm" variant="outline" className="text-xs flex-shrink-0">
          {loading ? '...' : '↻ Refresh'}
        </Btn>
      </div>

      {/* Map */}
      <div className="flex-1 relative">
        <WorkerMap
          workers={workers}
          instantJobs={instantJobs}
          userLocation={userLoc}
          className="w-full h-full"
        />

        {/* Stats overlay */}
        <div className="absolute top-3 right-3 flex flex-col gap-2 z-[999]">
          <div className="fh-card px-3 py-2 text-sm font-semibold text-[var(--ink)]">
            {workers.filter(w => w.status === 'available').length} available
          </div>
          {instantJobs.length > 0 && (
            <div className="px-3 py-1.5 rounded-xl text-xs font-bold text-white"
              style={{ background:'#EF4444' }}>
              ⚡ {instantJobs.length} urgent jobs
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
