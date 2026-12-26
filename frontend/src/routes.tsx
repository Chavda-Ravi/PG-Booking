import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { Registration } from './App';

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');
type Role = 'student' | 'pg_owner' | 'super_admin';
type User = { id: string; name: string; email: string; role: Role };
type Session = { token: string; expiresAt: number; user: User };
const storageKey = 'pg-booking-session';
const labels: Record<Role, string> = { student: 'Student', pg_owner: 'PG Owner', super_admin: 'Super Admin' };

function readSession(): Session | null {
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

function Login({ onLogin }: { onLogin: (session: Session) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit(event: FormEvent<HTMLFormElement>) {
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
      const session: Session = { token: data.token, expiresAt: Date.now() + data.expiresIn * 1000, user: data.user };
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

function Dashboard({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const { role } = useParams();
  const [message, setMessage] = useState('Loading dashboard…');
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`${apiUrl}/api/auth/dashboard/${session.user.role}`, {
          headers: { Authorization: `Bearer ${session.token}` }, signal: controller.signal,
        });
        if (response.status === 401) { onLogout(); return; }
        if (!response.ok) { setMessage('Unable to load dashboard.'); return; }
        setMessage(`Welcome, ${session.user.name}.`);
      } catch {
        if (!controller.signal.aborted) setMessage('Unable to reach the server.');
      }
    }
    void load();
    return () => controller.abort();
  }, [session, onLogout]);
  if (role !== session.user.role) return <Navigate to={`/dashboard/${session.user.role}`} replace />;
  return <main className="page"><section className="card login-card">
    <p className="eyebrow">PG Booking</p><h1>{labels[session.user.role]} dashboard</h1>
    <p role="status">{message}</p><button onClick={onLogout}>Log out</button>
  </section></main>;
}

export function AppRoutes() {
  const [session, setSession] = useState<Session | null>(readSession);
  const [checking, setChecking] = useState(!!session);
  const logout = useCallback(() => {
    sessionStorage.removeItem(storageKey);
    setSession(null);
  }, []);

  useEffect(() => {
    if (!session) { setChecking(false); return; }
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout>;
    const scheduleExpiry = () => {
      const remaining = session.expiresAt - Date.now();
      if (remaining <= 0) { logout(); return; }
      timeout = setTimeout(scheduleExpiry, Math.min(remaining, 2147483647));
    };
    scheduleExpiry();
    async function verify() {
      try {
        const response = await fetch(`${apiUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${session!.token}` }, signal: controller.signal,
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
  return <Routes>
    <Route path="/" element={<Registration />} />
    <Route path="/login" element={session ? <Navigate to={`/dashboard/${session.user.role}`} replace /> : <Login onLogin={setSession} />} />
    <Route path="/dashboard/:role" element={session ? <Dashboard session={session} onLogout={logout} /> : <Navigate to="/login" replace />} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

export function App() {
  return <BrowserRouter><AppRoutes /></BrowserRouter>;
}
