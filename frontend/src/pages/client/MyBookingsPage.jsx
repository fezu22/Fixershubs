// src/pages/client/MyBookingsPage.jsx
import ClientLayout from './ClientLayout';
export default function MyBookingsPage() {
  return (
    <ClientLayout active="bookings">
      <div className="fh-card p-12 text-center">
        <div className="text-5xl mb-4">📋</div>
        <h1 className="font-display text-2xl font-bold text-[var(--ink)] mb-2">My Bookings</h1>
        <p className="text-[var(--ink2)]">All your booking history will appear here.</p>
      </div>
    </ClientLayout>
  );
}
