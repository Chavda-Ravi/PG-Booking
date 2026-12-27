import { registerAccount } from '../services/registrationService.js';
import { loginAccount } from '../services/loginService.js';

export async function register(request, response) {
  response.locals.failureMessage = 'Unable to register. Please try again later.';
  const result = await registerAccount(request.body);
  if (result.invalid) return response.status(400).json({ message: result.invalid });
  if (result.duplicate) {
    return response.status(409).json({ message: 'An account with this email already exists.' });
  }
  response.status(201).json({ message: 'Registration successful.', user: result.user });
}

export async function login(request, response) {
  const { email, password } = request.body ?? {};
  if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' || !password || Buffer.byteLength(password, 'utf8') > 72) {
    response.status(400).json({ message: 'Enter a valid email and password.' });
    return;
  }
  response.locals.failureMessage = 'Unable to log in. Please try again later.';
  const result = await loginAccount({ email, password });
  if (result.incorrect) return response.status(401).json({ message: 'Incorrect email or password.' });
  if (result.suspended) return response.status(403).json({ message: 'This account is suspended.' });
  response.json(result);
}

export function currentUser(request, response) {
  response.json({ user: request.auth });
}
