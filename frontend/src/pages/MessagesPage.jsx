// src/pages/MessagesPage.jsx
import { useAuth } from '@/context/AuthContext';
export default function MessagesPage() {
  const { isWorker } = useAuth();
  return (
    <div className="pt-24 max-w-7xl mx-auto px-4 py-8">
      <h1 className="font-display text-2xl font-bold text-[var(--ink)] mb-4">Messages</h1>
      <div className="fh-card p-12 text-center">
        <div className="text-5xl mb-4">💬</div>
        <p className="text-[var(--ink2)]">Your conversations with {isWorker ? 'clients' : 'providers'} will appear here.</p>
      </div>
    </div>
  );
}
