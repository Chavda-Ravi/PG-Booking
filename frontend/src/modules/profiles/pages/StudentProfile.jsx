import { useEffect, useRef, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { Avatar } from '../../dashboard/components/Navbar.jsx';

export function StudentProfile({ apiUrl, token, onLogout, onNameChange }) {
  const [profile, setProfile] = useState(null);
  const [savedProfile, setSavedProfile] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const saveRequest = useRef(null);
  const endpoint = `${apiUrl}/api/student/profile`;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          onLogout();
          return;
        }
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (!response.ok) {
          setError(result.message || 'Unable to load your profile.');
          return;
        }
        setSavedProfile(result.profile);
        setProfile(result.profile);
      } catch {
        if (!controller.signal.aborted) setError('Unable to load your profile. Please try again.');
      }
    }
    void load();
    return () => {
      controller.abort();
      saveRequest.current?.abort();
    };
  }, [endpoint, token, onLogout]);

  function edit(field, value) {
    setProfile((current) => current && { ...current, [field]: value });
    setError('');
    setSuccess('');
  }

  function cancel() {
    setProfile(savedProfile);
    setError('');
    setSuccess('');
  }

  async function save(event) {
    event.preventDefault();
    if (!profile || saveRequest.current) return;
    setError('');
    setSuccess('');

    const name = profile.name.trim();
    const phoneNumber = profile.phoneNumber.trim();
    if (!name || name.length > 100) {
      setError('Name is required and must be at most 100 characters.');
      return;
    }
    const digitCount = phoneNumber.replace(/\D/g, '').length;
    if (!/^\+?[\d\s()-]+$/.test(phoneNumber) || digitCount < 7 || digitCount > 15) {
      setError('Enter a valid phone number containing 7 to 15 digits.');
      return;
    }

    const controller = new AbortController();
    saveRequest.current = controller;
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phoneNumber, collegeName: profile.collegeName.trim(), city: profile.city.trim() }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (response.status === 401) {
        onLogout();
        return;
      }
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (!response.ok) {
        setError(result.message || 'Unable to save your profile.');
        return;
      }
      setSavedProfile(result.profile);
      setProfile(result.profile);
      onNameChange(result.profile.name);
      setSuccess('Profile saved.');
    } catch {
      if (!controller.signal.aborted) setError('Unable to save your profile. Please try again.');
    } finally {
      saveRequest.current = null;
      if (!controller.signal.aborted) setSaving(false);
    }
  }

  return (
    <main className="profile-page">
      <h1>My Profile</h1>
      {!profile && !error && <p role="status">Loading profile…</p>}
      {!profile && error && <p className="notice error" role="alert">{error}</p>}
      {profile && (
        <form className="profile-form" onSubmit={save} noValidate>
          <div className="profile-identity">
            <Avatar name={savedProfile.name} />
            <div>
              <h2>{savedProfile.name}</h2>
              <span>Student</span>
            </div>
          </div>
          <fieldset className="profile-fields" aria-label="Profile details" disabled={saving}>
            <label>
              Full name
              <input autoComplete="name" required maxLength={100} value={profile.name} onChange={(e) => edit('name', e.target.value)} />
            </label>
            <label>
              Email address
              <span className="profile-email">
                <input type="email" autoComplete="email" value={profile.email} readOnly />
                <LockKeyhole size={16} aria-hidden="true" />
              </span>
            </label>
            <label>
              Phone number
              <input type="tel" autoComplete="tel" required value={profile.phoneNumber} onChange={(e) => edit('phoneNumber', e.target.value)} />
            </label>
            <label>
              City
              <input autoComplete="address-level2" maxLength={100} value={profile.city} onChange={(e) => edit('city', e.target.value)} />
            </label>
            <label className="profile-college">
              College name
              <input maxLength={120} value={profile.collegeName} onChange={(e) => edit('collegeName', e.target.value)} />
            </label>
          </fieldset>
          {error && <p className="notice error" role="alert">{error}</p>}
          {success && <p className="notice success" role="status">{success}</p>}
          <div className="profile-actions">
            <button type="button" disabled={saving} onClick={cancel}>Cancel</button>
            <button className="primary-action" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
          </div>
        </form>
      )}
    </main>
  );
}
