import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export function Registration() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('student');
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setSuccess(false);
    if (!name.trim() || !email.trim() || !phoneNumber.trim() || !password || !confirmPassword) {
      setMessage('Please complete all fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setMessage('Please enter a valid email address.');
      return;
    }
    if (password.length < 8 || !password.trim() || new TextEncoder().encode(password).length > 72) {
      setMessage('Password must be at least 8 characters and no more than 72 UTF-8 bytes.');
      return;
    }
    if (password !== confirmPassword) {
      setMessage('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${apiUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phoneNumber, password, role }),
      });
      const result: { message?: string } = await response.json();
      if (!response.ok) {
        setMessage(result.message || 'Unable to register. Please try again.');
        return;
      }
      setSuccess(true);
      setMessage('Your account has been created successfully.');
      setName('');
      setEmail('');
      setPhoneNumber('');
      setPassword('');
      setConfirmPassword('');
      setRole('student');
    } catch {
      setMessage('Unable to reach the server. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="page">
      <div className="layout">
        <header className="intro">
          <div className="brand"><span className="brand-mark" aria-hidden="true">P</span> PG Booking</div>
          <div className="intro-copy">
            <p className="eyebrow">A place to get started</p>
            <h1>Online PG<br />Booking System</h1>
            <p>Find your next place to stay or connect with students looking for a home.</p>
          </div>
        </header>
        <section className="card" aria-labelledby="register-title">
          <div className="card-heading">
            <p className="eyebrow">Join PG Booking</p>
            <h2 id="register-title">Create your account</h2>
            <p>Enter your details to get started.</p>
          </div>
          <form onSubmit={handleSubmit} noValidate>
            <div className="fields">
              <label>Full name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="Your full name" required /></label>
              <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
              <label>Phone number<input type="tel" autoComplete="tel" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="+91 98765 43210" required /></label>
              <label>I am a<select value={role} onChange={(event) => setRole(event.target.value)}><option value="student">Student</option><option value="pg_owner">PG Owner</option></select></label>
              <label>Password<input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required /></label>
              <label>Confirm password<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Re-enter your password" required /></label>
            </div>
            {message && <p className={success ? 'notice success' : 'notice error'} role={success ? 'status' : 'alert'}>{message}</p>}
            <button type="submit" disabled={loading}>{loading ? 'Creating account…' : 'Create account'} <span aria-hidden="true">→</span></button>
            <p className="auth-link">Already have an account? <Link to="/login">Log in</Link></p>
          </form>
        </section>
      </div>
    </main>
  );
}
