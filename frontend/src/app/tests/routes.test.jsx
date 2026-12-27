// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { AppRoutes } from '../routes/routes.jsx';

const user = { id: '123', name: 'A Student', email: 'student@example.com', role: 'student' };

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

function renderAt(path) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
}

function openAccount() {
  const trigger = screen.getByRole('button', { name: /Account menu/ });
  fireEvent.click(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  return within(document.getElementById(trigger.getAttribute('aria-controls')));
}

test('logs in, loads a protected dashboard and logs out', async () => {
  const fetchMock = vi.fn().mockImplementation(async (url) => {
    if (url.endsWith('/login')) {
      return { ok: true, json: async () => ({ token: 'test-token', expiresIn: 3600, user }) };
    }
    return { ok: true, json: async () => ({ user }) };
  });
  vi.stubGlobal('fetch', fetchMock);
  renderAt('/login');
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: user.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
  await screen.findByRole('heading', { name: 'Student dashboard' });
  await screen.findByText('Welcome, A Student.');
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/dashboard/student'))).toBe(true);
  expect(sessionStorage.getItem('pg-booking-session')).toContain('test-token');
  fireEvent.click(openAccount().getByRole('button', { name: 'Logout' }));
  await screen.findByRole('heading', { name: 'Log in' });
  expect(sessionStorage.getItem('pg-booking-session')).toBeNull();
});

test('shows login errors and protects dashboards without a session', async () => {
  const mock = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ message: 'Incorrect email or password.' }) });
  vi.stubGlobal('fetch', mock);
  renderAt('/dashboard/student');
  await screen.findByRole('heading', { name: 'Log in' });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
  expect(screen.getByRole('alert').textContent).toMatch(/valid email and password/i);
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: user.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong' } });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/incorrect email or password/i));
});

test('verifies a restored session and redirects to its role', async () => {
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'test-token', expiresAt: Date.now() + 60000, user }));
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ user }) });
  vi.stubGlobal('fetch', fetchMock);
  renderAt('/dashboard/super_admin');
  await screen.findByRole('heading', { name: 'Student dashboard' });
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/me'))).toBe(true);
});

test.each([
  ['pg_owner', 'PG Owner dashboard'],
  ['super_admin', 'Super Admin dashboard'],
])('opens the %s dashboard after login', async (role, heading) => {
  const signedInUser = { ...user, role };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: true, json: async () => ({ token: 'test-token', expiresIn: 3600, user: signedInUser }),
  }));
  renderAt('/login');
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: user.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
  await screen.findByRole('heading', { name: heading });
});

test('clears expired and server-rejected sessions', async () => {
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'expired', expiresAt: Date.now() - 1000, user }));
  const view = renderAt('/dashboard/student');
  await screen.findByRole('heading', { name: 'Log in' });
  expect(sessionStorage.getItem('pg-booking-session')).toBeNull();
  view.unmount();
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'invalid', expiresAt: Date.now() + 60000, user }));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }));
  renderAt('/dashboard/student');
  await screen.findByRole('heading', { name: 'Log in' });
  expect(sessionStorage.getItem('pg-booking-session')).toBeNull();
});

const studentProfile = {
  name: user.name, email: user.email, phoneNumber: '+1 202 555 0100', collegeName: 'Example College', city: 'Surat',
};

test('loads, validates, and saves a profile from the Student dashboard', async () => {
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'test-token', expiresAt: Date.now() + 60000, user }));
  const updated = { ...studentProfile, name: 'Updated Name', phoneNumber: '+91 98765 43210', collegeName: 'New College', city: 'Rajkot' };
  const fetchMock = vi.fn(async (url, options) => {
    if (options?.method === 'PATCH') {
      return { ok: true, json: async () => ({ profile: updated }) };
    }
    return { ok: true, json: async () => url.endsWith('/profile') ? { profile: studentProfile } : { user } };
  });
  vi.stubGlobal('fetch', fetchMock);
  renderAt('/dashboard/student');
  await screen.findByRole('heading', { name: 'Student dashboard' });
  fireEvent.click(openAccount().getByRole('link', { name: 'My Profile' }));
  expect(screen.getByRole('status').textContent).toMatch(/loading profile/i);
  expect(screen.getByRole('button', { name: /Account menu/ }).getAttribute('aria-expanded')).toBe('false');
  expect(screen.getByRole('heading', { name: 'My Profile' })).toBeTruthy();

  const name = await screen.findByLabelText('Full name');
  const email = screen.getByLabelText('Email address');
  const phone = screen.getByLabelText('Phone number');
  const college = screen.getByLabelText('College name');
  const city = screen.getByLabelText('City');
  expect([name.value, email.value, phone.value, college.value, city.value]).toEqual(Object.values(studentProfile));
  expect(email.readOnly).toBe(true);

  fireEvent.change(phone, { target: { value: '123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  expect(screen.getByRole('alert').textContent).toMatch(/7 to 15 digits/);
  expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'PATCH')).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(phone.value).toBe(studentProfile.phoneNumber);
  expect(screen.queryByRole('alert')).toBeNull();

  fireEvent.change(name, { target: { value: updated.name } });
  fireEvent.change(phone, { target: { value: updated.phoneNumber } });
  fireEvent.change(college, { target: { value: updated.collegeName } });
  fireEvent.change(city, { target: { value: updated.city } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  await screen.findByText('Profile saved.');
  const [url, options] = fetchMock.mock.calls.find(([, options]) => options?.method === 'PATCH');
  expect(url).toMatch(/\/api\/student\/profile$/);
  expect(options?.headers).toMatchObject({ Authorization: 'Bearer test-token' });
  expect(JSON.parse(options?.body)).toEqual({
    name: updated.name, phoneNumber: updated.phoneNumber, collegeName: updated.collegeName, city: updated.city,
  });
  fireEvent.change(name, { target: { value: 'Unsaved' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(name.value).toBe(updated.name);
  expect(openAccount().getByRole('link', { name: 'My Profile' }).getAttribute('aria-current')).toBe('page');
  fireEvent.click(screen.getByRole('link', { name: 'PG Booking' }));
  await screen.findByText('Welcome, Updated Name.');
});

test('displays profile save errors and preserves the edited values for retry', async () => {
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'test-token', expiresAt: Date.now() + 60000, user }));
  vi.stubGlobal('fetch', vi.fn(async (url, options) => {
    if (options?.method === 'PATCH') return { ok: false, json: async () => ({ message: 'Unable to save your profile.' }) };
    return { ok: true, json: async () => url.endsWith('/profile') ? { profile: studentProfile } : { user } };
  }));
  renderAt('/dashboard/student/profile');
  const city = await screen.findByLabelText('City');
  fireEvent.change(city, { target: { value: 'Rajkot' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));
  expect((await screen.findByRole('alert')).textContent).toMatch(/unable to save/i);
  expect(city.value).toBe('Rajkot');
});

test('redirects signed-out visitors from the Student profile to login', async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  renderAt('/dashboard/student/profile');
  await screen.findByRole('heading', { name: 'Log in' });
  expect(fetchMock).not.toHaveBeenCalled();
});

test('redirects a PG Owner away from the Student profile', async () => {
  const owner = { ...user, role: 'pg_owner' };
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'test-token', expiresAt: Date.now() + 60000, user: owner }));
  const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ user: owner }) });
  vi.stubGlobal('fetch', fetchMock);
  renderAt('/dashboard/student/profile');
  await screen.findByRole('heading', { name: 'PG Owner dashboard' });
  expect(openAccount().getByRole('link', { name: 'My Profile' }).getAttribute('href')).toBe('/dashboard/pg_owner/profile');
  expect(fetchMock.mock.calls.some(([url]) => url.endsWith('/profile'))).toBe(false);
});

test.each([
  ['student', 'Student', 'Home', ['Explore PGs', 'My Bookings', 'Wishlist', 'Messages']],
  ['pg_owner', 'PG Owner', 'Dashboard', ['My Properties', 'Booking Requests', 'Student Records', 'Messages']],
])('navigates the %s dashboard and logs out from a subpage', async (role, label, home, features) => {
  const signedInUser = { ...user, role, name: 'Example User' };
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'test-token', expiresAt: Date.now() + 60000, user: signedInUser }));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ user: signedInUser }) }));
  renderAt(`/dashboard/${role}`);
  await screen.findByRole('heading', { name: `${label} dashboard` });
  await screen.findByText('Welcome, Example User.');
  const navbar = within(screen.getByRole('navigation', { name: 'Dashboard navigation' }));
  expect(navbar.getAllByRole('link').map((link) => link.textContent)).toEqual([home, ...features]);
  const dashboard = navbar.getByRole('link', { name: home });
  expect(dashboard.getAttribute('aria-current')).toBe('page');

  for (const feature of features) {
    const link = navbar.getByRole('link', { name: feature });
    expect(link.getAttribute('href')).toMatch(new RegExp(`^/dashboard/${role}/`));
    fireEvent.click(link);
    await screen.findByRole('heading', { name: feature });
    expect(screen.getByText(/available in a future increment/)).toBeTruthy();
    expect(link.getAttribute('aria-current')).toBe('page');
    expect(dashboard.getAttribute('aria-current')).toBeNull();
  }

  fireEvent.click(dashboard);
  await screen.findByRole('heading', { name: `${label} dashboard` });
  fireEvent.click(navbar.getByRole('link', { name: 'Messages' }));
  if (role === 'pg_owner') {
    fireEvent.click(openAccount().getByRole('link', { name: 'My Profile' }));
    await screen.findByRole('heading', { name: 'My Profile' });
    expect(screen.getByText(/available in a future increment/)).toBeTruthy();
  }
  fireEvent.click(openAccount().getByRole('button', { name: 'Logout' }));
  await screen.findByRole('heading', { name: 'Log in' });
  expect(sessionStorage.getItem('pg-booking-session')).toBeNull();
});

test('shows verified account details and dismisses the dropdown on Escape and outside interaction', async () => {
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'valid', expiresAt: Date.now() + 60000, user }));
  const verified = { ...user, name: 'Example Student' };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ user: verified }) }));
  renderAt('/dashboard/student/messages');
  const trigger = await screen.findByRole('button', { name: 'Account menu for Example Student' });
  expect(trigger.textContent).toContain('ES');
  const menu = openAccount();
  expect(menu.getByText(verified.email)).toBeTruthy();
  expect(menu.getByText(verified.name)).toBeTruthy();
  const profile = menu.getByRole('link', { name: 'My Profile' });
  expect(profile.nextElementSibling).toBe(menu.getByRole('button', { name: 'Logout' }));
  profile.focus();
  fireEvent.keyDown(profile, { key: 'Escape' });
  expect(document.activeElement).toBe(trigger);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
  openAccount();
  fireEvent.pointerDown(screen.getByRole('main'));
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
});

test.each(['student', 'pg_owner'])('closes the %s drawer after navigating and ends with My Profile and Logout', async (role) => {
  const signedInUser = { ...user, role };
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'valid', expiresAt: Date.now() + 60000, user: signedInUser }));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ user: signedInUser }) }));
  renderAt(`/dashboard/${role}`);
  const open = await screen.findByRole('button', { name: 'Open navigation' });
  // jsdom exposes the dialog element without native modal methods.
  const drawer = document.querySelector('dialog');
  drawer.showModal = () => { drawer.open = true; };
  drawer.close = () => { drawer.open = false; };
  fireEvent.click(open);
  const menu = within(screen.getByRole('dialog', { name: 'Navigation' }));
  const links = menu.getAllByRole('link');
  expect(links.at(-1).textContent).toBe('My Profile');
  expect(links.at(-1).nextElementSibling).toBe(menu.getByRole('button', { name: 'Logout' }));
  fireEvent.click(menu.getByRole('link', { name: 'Messages' }));
  await screen.findByRole('heading', { name: 'Messages' });
  expect(drawer.open).toBe(false);
  fireEvent.click(open);
  fireEvent.click(menu.getByRole('button', { name: 'Logout' }));
  await screen.findByRole('heading', { name: 'Log in' });
  expect(sessionStorage.getItem('pg-booking-session')).toBeNull();
});

test.each(['/dashboard/student/wishlist', '/dashboard/pg_owner/booking-requests'])(
  'protects %s when there is no session', async (path) => {
    renderAt(path);
    await screen.findByRole('heading', { name: 'Log in' });
    expect(screen.queryByRole('navigation', { name: 'Dashboard navigation' })).toBeNull();
  },
);

test.each([
  ['student', '/dashboard/pg_owner/booking-requests', 'Student dashboard'],
  ['pg_owner', '/dashboard/student/wishlist', 'PG Owner dashboard'],
  ['super_admin', '/dashboard/student/messages', 'Super Admin dashboard'],
])('redirects %s from another role’s subpage', async (role, path, heading) => {
  const signedInUser = { ...user, role, name: '' };
  sessionStorage.setItem('pg-booking-session', JSON.stringify({ token: 'test-token', expiresAt: Date.now() + 60000, user: signedInUser }));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ user: signedInUser }) }));
  renderAt(path);
  await screen.findByRole('heading', { name: heading });
  await screen.findByText('Welcome.');
});
