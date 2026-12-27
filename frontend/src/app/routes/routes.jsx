import { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { Registration } from '../../modules/auth/pages/Registration.jsx';
import { DashboardHome, DashboardLayout } from '../../modules/dashboard/layouts/DashboardLayout.jsx';
import { dashboardLinks, profileLink } from '../../modules/dashboard/constants/dashboardLinks.js';
import { StudentProfile } from '../../modules/profiles/pages/StudentProfile.jsx';

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
const storageKey = 'pg-booking-session';
const labels = { student: 'Student', pg_owner: 'PG Owner', super_admin: 'Super Admin' };

function readSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (typeof value?.token === 'string' && Number.isFinite(value.expiresAt) && value.expiresAt > Date.now()) {
      return value;
    }
  } catch {
    // Invalid saved state is treated as a signed-out session.
  }
  sessionStorage.removeItem(storageKey);
  return null;
}

function Login({ onLogin }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    setMessage('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
      setMessage('Enter a valid email and password.');
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.message || 'Unable to log in.');
        return;
      }
      const session = { token: data.token, expiresAt: Date.now() + data.expiresIn * 1000, user: data.user };
      sessionStorage.setItem(storageKey, JSON.stringify(session));
      onLogin(session);
      navigate(`/dashboard/${session.user.role}`, { replace: true });
    } catch {
      setMessage('Unable to reach the server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return <main className="page"><section className="card login-card">
    <div className="card-heading"><p className="eyebrow">Welcome back</p><h1>Log in</h1><p>Enter your account details to continue.</p></div>
    <form onSubmit={submit} noValidate>
      <div className="login-fields">
        <label>Email address<input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
      </div>
      {message && <p className="notice error" role="alert">{message}</p>}
      <button disabled={loading}>{loading ? 'Logging in…' : 'Log in'}</button>
      <p className="auth-link">New to PG Booking? <Link to="/">Create an account</Link></p>
    </form>
  </section></main>;
}

function Dashboard({ session, onLogout }) {
  const { role, name } = session.user;
  const [message, setMessage] = useState('Loading dashboard…');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${apiUrl}/api/auth/dashboard/${role}`, {
          headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) { onLogout(); return; }
        if (!response.ok) { setMessage('Unable to load dashboard.'); return; }
        setMessage(name?.trim() ? `Welcome, ${name}.` : 'Welcome.');
      } catch {
        if (!controller.signal.aborted) setMessage('Unable to reach the server.');
      }
    }
    void load();
    return () => controller.abort();
  }, [session.token, role, name, onLogout]);
  if (role !== 'super_admin') {
    return <DashboardHome role={role} title={`${labels[role]} dashboard`} message={message} />;
  }
  return <main className="page"><section className="card login-card">
    <p className="eyebrow">PG Booking</p><h1>{labels[session.user.role]} dashboard</h1>
    <p role="status">{message}</p>
    <button onClick={onLogout}>Log out</button>
  </section></main>;
}

function DashboardAccess({ session, onLogout }) {
  const { role } = useParams();
  if (!session) return <Navigate to="/login" replace />;
  if (role !== session.user.role) return <Navigate to={`/dashboard/${session.user.role}`} replace />;
  if (role === 'super_admin') return <Outlet />;
  return <DashboardLayout user={session.user} onLogout={onLogout} />;
}

function DashboardSection({ session, onLogout, onNameChange }) {
  const { section } = useParams();
  const { role } = session.user;
  if (!dashboardLinks[role]) return <Navigate to={`/dashboard/${role}`} replace />;
  const item = section === profileLink.path ? profileLink : dashboardLinks[role].find(({ path }) => path === section);
  if (!item) return <Navigate to={`/dashboard/${role}`} replace />;

  if (role === 'student' && section === 'profile') {
    return <StudentProfile key={session.token} apiUrl={apiUrl} token={session.token} onLogout={onLogout} onNameChange={onNameChange} />;
  }
  return <main className="dashboard-section">
    <h1>{item.label}</h1>
    <p>This feature will be available in a future increment.</p>
  </main>;
}

export function AppRoutes() {
  const [session, setSession] = useState(readSession);
  const [checking, setChecking] = useState(!!session);
  const logout = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setSession(null);
  }, []);

  useEffect(() => {
    if (!session) { setChecking(false); return; }
    const controller = new AbortController();
    let timeout;
    const scheduleExpiry = () => {
      const remaining = session.expiresAt - Date.now();
      if (remaining <= 0) { logout(); return; }
      timeout = setTimeout(scheduleExpiry, Math.min(remaining, 2147483647));
    };
    scheduleExpiry();
    async function verify() {
      try {
        const response = await fetch(`${apiUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal,
        });
        if (response.status === 401) { logout(); return; }
        if (!response.ok) throw new Error('Session verification failed');
        const data = await response.json();
        setSession((current) => current ? { ...current, user: data.user } : null);
      } catch {
        if (!controller.signal.aborted) logout();
      } finally {
        if (!controller.signal.aborted) setChecking(false);
      }
    }
    if (checking) void verify();
    return () => { clearTimeout(timeout); controller.abort(); };
  }, [session?.token, session?.expiresAt, checking, logout]);

  if (checking) return <main className="page"><p role="status">Checking session…</p></main>;

  function updateSessionName(name) {
    if (!session || session.user.name === name) return;
    const updated = { ...session, user: { ...session.user, name } };
    sessionStorage.setItem(storageKey, JSON.stringify(updated));
    setSession(updated);
  }

  return <Routes>
    <Route path="/" element={<Registration />} />
    <Route path="/login" element={session ? <Navigate to={`/dashboard/${session.user.role}`} replace /> : <Login onLogin={setSession} />} />
    <Route path="/dashboard/:role" element={<DashboardAccess session={session} onLogout={logout} />}>
      <Route index element={<Dashboard session={session} onLogout={logout} />} />
      <Route path=":section" element={<DashboardSection session={session} onLogout={logout} onNameChange={updateSessionName} />} />
      <Route path="*" element={<Navigate to=".." replace />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

export function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
