// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Registration } from './App';

function App() {
  return <MemoryRouter><Registration /></MemoryRouter>;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function fillForm() {
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Test Student' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'student@example.com' } });
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+91 98765 43210' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'password123' } });
}

test('validates required fields, email and matching passwords', () => {
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  expect(screen.getByRole('alert').textContent).toMatch(/complete all fields/i);
  fillForm();
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'bad-email' } });
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  expect(screen.getByRole('alert').textContent).toMatch(/valid email/i);
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'student@example.com' } });
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different' } });
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  expect(screen.getByRole('alert').textContent).toMatch(/do not match/i);
  expect(fetchMock).not.toHaveBeenCalled();
});

test('sends registration to the API and shows success', async () => {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ message: 'Registration successful.' }),
  });
  vi.stubGlobal('fetch', fetchMock);
  render(<App />);
  fillForm();
  fireEvent.change(screen.getByLabelText('I am a'), { target: { value: 'pg_owner' } });
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/created successfully/i));
  expect(fetchMock).toHaveBeenCalledOnce();
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toMatch(/\/api\/auth\/register$/);
  expect(options.method).toBe('POST');
  expect(JSON.parse(options.body)).toEqual({
    name: 'Test Student', email: 'student@example.com', phoneNumber: '+91 98765 43210',
    password: 'password123', role: 'pg_owner',
  });
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('');
});

test('shows the API error', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
    ok: false,
    json: async () => ({ message: 'An account with this email already exists.' }),
  }));
  render(<App />);
  fillForm();
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/already exists/i));
});

test('disables submission while registration is in progress', async () => {
  let resolveRequest!: (response: { ok: boolean; json: () => Promise<object> }) => void;
  vi.stubGlobal('fetch', vi.fn().mockReturnValue(new Promise((resolve) => { resolveRequest = resolve; })));
  render(<App />);
  fillForm();
  fireEvent.click(screen.getByRole('button', { name: /create account/i }));
  expect((screen.getByRole('button', { name: /creating account/i }) as HTMLButtonElement).disabled).toBe(true);
  resolveRequest({ ok: true, json: async () => ({}) });
  await waitFor(() => expect(screen.getByRole('status')).toBeTruthy());
});
