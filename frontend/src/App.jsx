// src/App.jsx — FixerHub v2.0
import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import Navbar from '@/components/layout/Navbar';
import { ToastContainer, Spinner } from '@/components/ui';
import AISupportChat from '@/components/ai/AISupportChat';

const HomePage         = lazy(() => import('@/pages/HomePage'));
const WorkersPage      = lazy(() => import('@/pages/WorkersPage'));
const WorkerProfilePage= lazy(() => import('@/pages/WorkerProfilePage'));
const BookingDetailPage= lazy(() => import('@/pages/BookingDetailPage'));
const MessagesPage     = lazy(() => import('@/pages/MessagesPage'));
const SettingsPage     = lazy(() => import('@/pages/SettingsPage'));
const MapPage          = lazy(() => import('@/pages/MapPage'));
const LoginPage        = lazy(() => import('@/pages/shared/LoginPage'));
const RegisterPage     = lazy(() => import('@/pages/shared/RegisterPage'));
const IDVerifyPage     = lazy(() => import('@/pages/shared/IDVerificationPage'));
const ClientDashboard  = lazy(() => import('@/pages/client/ClientDashboardPage'));
const MyBookingsPage   = lazy(() => import('@/pages/client/MyBookingsPage'));
const InstantJobPage   = lazy(() => import('@/pages/client/InstantJobPage'));
const ReferralPage     = lazy(() => import('@/pages/client/ReferralPage'));
const WorkerDashboard  = lazy(() => import('@/pages/worker/WorkerDashboardPage'));
const CreateGigPage    = lazy(() => import('@/pages/worker/CreateGigPage'));
const MyGigsPage       = lazy(() => import('@/pages/worker/MyGigsPage'));
const OrdersPage       = lazy(() => import('@/pages/worker/OrdersPage'));
const EarningsPage     = lazy(() => import('@/pages/worker/EarningsPage'));
const SubscriptionPage = lazy(() => import('@/pages/worker/SubscriptionPage'));
const AnalyticsPage    = lazy(() => import('@/pages/worker/AnalyticsPage'));

const Loading = () => (
  <div className="min-h-screen flex items-center justify-center bg-[var(--bg)]">
    <Spinner size={28} color="var(--primary)"/>
  </div>
);

function PrivateRoute({ children, workerOnly, clientOnly }) {
  const { isLoggedIn, isWorker, isClient, loading } = useAuth();
  const { pathname } = useLocation();
  if (loading) return <Loading/>;
  if (!isLoggedIn) return <Navigate to={`/login?redirect=${pathname}`} replace/>;
  if (workerOnly && !isWorker) return <Navigate to="/my-dashboard" replace/>;
  if (clientOnly && !isClient) return <Navigate to="/dashboard" replace/>;
  return children;
}

function AppRoutes() {
  const { isLoggedIn, isWorker, loading } = useAuth();
  if (loading) return <Loading/>;
  return (
    <>
      <Navbar/>
      <Suspense fallback={<Loading/>}>
        <Routes>
          <Route path="/"            element={<HomePage/>}/>
          <Route path="/workers"     element={<WorkersPage/>}/>
          <Route path="/workers/:id" element={<WorkerProfilePage/>}/>
          <Route path="/map"         element={<MapPage/>}/>
          <Route path="/login"       element={isLoggedIn ? <Navigate to={isWorker?'/dashboard':'/my-dashboard'} replace/> : <LoginPage/>}/>
          <Route path="/register"    element={isLoggedIn ? <Navigate to="/verify" replace/> : <RegisterPage/>}/>
          <Route path="/verify"      element={<PrivateRoute><IDVerifyPage/></PrivateRoute>}/>
          <Route path="/bookings/:id"element={<PrivateRoute><BookingDetailPage/></PrivateRoute>}/>
          <Route path="/messages"    element={<PrivateRoute><MessagesPage/></PrivateRoute>}/>
          <Route path="/settings"    element={<PrivateRoute><SettingsPage/></PrivateRoute>}/>
          <Route path="/referrals"   element={<PrivateRoute><ReferralPage/></PrivateRoute>}/>
          <Route path="/my-dashboard"element={<PrivateRoute clientOnly><ClientDashboard/></PrivateRoute>}/>
          <Route path="/my-bookings" element={<PrivateRoute clientOnly><MyBookingsPage/></PrivateRoute>}/>
          <Route path="/instant-job" element={<PrivateRoute clientOnly><InstantJobPage/></PrivateRoute>}/>
          <Route path="/dashboard"   element={<PrivateRoute workerOnly><WorkerDashboard/></PrivateRoute>}/>
          <Route path="/my-gigs"     element={<PrivateRoute workerOnly><MyGigsPage/></PrivateRoute>}/>
          <Route path="/gigs/create" element={<PrivateRoute workerOnly><CreateGigPage/></PrivateRoute>}/>
          <Route path="/orders"      element={<PrivateRoute workerOnly><OrdersPage/></PrivateRoute>}/>
          <Route path="/earnings"    element={<PrivateRoute workerOnly><EarningsPage/></PrivateRoute>}/>
          <Route path="/subscriptions" element={<PrivateRoute workerOnly><SubscriptionPage/></PrivateRoute>}/>
          <Route path="/analytics"   element={<PrivateRoute workerOnly><AnalyticsPage/></PrivateRoute>}/>
          <Route path="*" element={
            <div className="min-h-screen pt-24 flex items-center justify-center bg-[var(--bg)]">
              <div className="text-center"><div className="font-display text-9xl font-black text-[var(--bdr)]">404</div>
                <h1 className="font-display text-2xl font-bold text-[var(--ink)] mt-4 mb-6">Page not found</h1>
                <a href="/" className="btn btn-primary btn-lg">Go home</a></div>
            </div>}/>
        </Routes>
      </Suspense>
      <AISupportChat/>
      <ToastContainer/>
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes/>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
