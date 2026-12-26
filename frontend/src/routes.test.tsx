// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { AppRoutes } from './routes';

const user = { id: '123', name: 'A Student', email: 'student@example.com', role: 'student' };

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  return render(<MemoryRouter initialEntries={[path]}><AppRoutes /></MemoryRouter>);
}

test('logs in, loads a protected dashboard and logs out', async () => {
  const fetchMock = vi.fn().mockImplementation(async (url: string) => {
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
  fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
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
