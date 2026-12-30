import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import './index.css';
import './i18n';

import Home from './pages/Home';
import Signup from './pages/Signup';
import Login from './pages/Login';
import StudioDashboard from './pages/StudioDashboard';
import StudioSettings from './pages/StudioSettings';
import StudioProfile from './pages/StudioProfile';
import UserDashboardLayout from './pages/dashboard/UserDashboardLayout';
import Overview from './pages/dashboard/Overview';
import BrowseClasses from './pages/dashboard/BrowseClasses';
import BrowseStudios from './pages/dashboard/BrowseStudios';
import Bookings from './pages/dashboard/Bookings';
import UserSettings from './pages/UserSettings';
import RoleRoute from './components/RoleRoute';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import AdminDashboard from './pages/AdminDashboard';
import Pricing from './pages/Pricing';
import Privacy from './pages/Privacy';
import Groups from './pages/Groups';
import GroupProfile from './pages/GroupProfile';
import EventDetail from './pages/EventDetail';
import Messages from './pages/Messages';
import Studios from './pages/Studios';
import Nutrition from './pages/Nutrition';
import RunningLayout from './pages/running/RunningLayout';
import Progress from './pages/running/Progress';
import Plan from './pages/running/Plan';
import Statistics from './pages/running/Statistics';
import LogRun from './pages/running/LogRun';
import GarminDevices from './pages/running/GarminDevices';
import GarminCallback from './pages/running/GarminCallback';
import Runners from './pages/running/Runners';
import RunnerView from './pages/running/RunnerView';
// Leaflet is heavy: the run page loads on demand.
const RunDetail = React.lazy(() => import('./pages/running/RunDetail'));
const Wrapped = React.lazy(() => import('./pages/running/Wrapped'));
const RouteBuilder = React.lazy(() => import('./pages/running/RouteBuilder'));
import RouteList from './pages/running/RouteList';
import Blog from './pages/Blog';
import BlogPost from './pages/BlogPost';
import AdminBlog from './pages/AdminBlog';
import StudioBlog from './pages/StudioBlog';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <HelmetProvider>
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot" element={<ForgotPassword />} />
        <Route path="/reset" element={<ResetPassword />} />

        {/* Public studio directory + profile */}
        <Route path="/studios" element={<Studios />} />
        <Route path="/studios/:key" element={<StudioProfile />} />
        <Route path="/he/studios/:key" element={<StudioProfile />} />
        <Route path="/studios/:key/blog" element={<Blog />} />
        <Route path="/he/studios/:key/blog" element={<Blog />} />

        {/* Studio-only routes */}
        <Route path="/studio" element={<RoleRoute allow={['studio']}><StudioDashboard /></RoleRoute>} />
        <Route path="/studio/settings" element={<RoleRoute allow={['studio']}><StudioSettings /></RoleRoute>} />
        <Route path="/studio/blog" element={<RoleRoute allow={['studio']}><StudioBlog /></RoleRoute>} />

        {/* Admin */}
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/blog" element={<AdminBlog />} />

        {/* Blog */}
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route path="/he/blog" element={<Blog />} />
        <Route path="/he/blog/:slug" element={<BlogPost />} />

        {/* Public */}
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/he/privacy" element={<Privacy />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/groups/:id" element={<GroupProfile />} />
        <Route path="/events/:eventId" element={<EventDetail />} />

        {/* Logged-in (any role) */}
        <Route path="/messages" element={<RoleRoute allow={['user', 'studio']}><Messages /></RoleRoute>} />

        {/* User-only routes */}
        <Route path="/dashboard" element={<RoleRoute allow={['user']}><UserDashboardLayout /></RoleRoute>}>
          <Route index element={<Overview />} />
          <Route path="classes" element={<BrowseClasses />} />
          <Route path="studios" element={<BrowseStudios />} />
          <Route path="bookings" element={<Bookings />} />
        </Route>
        <Route path="/training-plan" element={<Navigate to="/running/plan" replace />} />
        <Route path="/nutrition" element={<RoleRoute allow={['user']}><Nutrition /></RoleRoute>} />
        <Route path="/running" element={<RoleRoute allow={['user']}><RunningLayout /></RoleRoute>}>
          <Route index element={<Progress />} />
          <Route path="plan" element={<Plan />} />
          <Route path="statistics" element={<Statistics />} />
          <Route path="log" element={<LogRun />} />
          <Route path="devices" element={<GarminDevices />} />
          <Route path="devices/callback" element={<GarminCallback />} />
          <Route path="people" element={<Runners />} />
          <Route path="u/:id" element={<RunnerView />} />
          <Route path="routes" element={<RouteList />} />
          <Route path="routes/new" element={<React.Suspense fallback={<div className="py-16 text-center text-ink-400">…</div>}><RouteBuilder /></React.Suspense>} />
          <Route path="routes/:id" element={<React.Suspense fallback={<div className="py-16 text-center text-ink-400">…</div>}><RouteBuilder /></React.Suspense>} />
          <Route path="wrapped/:year?" element={<React.Suspense fallback={<div className="py-16 text-center text-ink-400">…</div>}><Wrapped /></React.Suspense>} />
          <Route path="runs/:id" element={<React.Suspense fallback={<div className="py-16 text-center text-ink-400">…</div>}><RunDetail /></React.Suspense>} />
        </Route>
        <Route path="/settings" element={<RoleRoute allow={['user']}><UserSettings /></RoleRoute>} />
      </Routes>
    </Router>
    </HelmetProvider>
  </React.StrictMode>
);
