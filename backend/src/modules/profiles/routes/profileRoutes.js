import { Router } from 'express';
import { authenticate, requireRole } from '../../auth/middleware/authMiddleware.js';
import { getProfile, saveProfile } from '../services/profileService.js';

export const studentProfileRouter = Router();
const studentOnly = requireRole('student', 'Only Students can access this profile.');

function sendProfile(response, result) {
  if (result.expired) return response.status(401).json({ message: 'Session expired or invalid. Please log in.' });
  if (result.invalid) return response.status(400).json({ message: result.invalid });
  response.json({ profile: result.profile });
}

studentProfileRouter.get('/', authenticate, studentOnly, async (request, response) => {
  response.locals.failureMessage = 'Unable to load your profile. Please try again.';
  sendProfile(response, await getProfile(request.auth.id));
});

studentProfileRouter.patch('/', authenticate, studentOnly, async (request, response) => {
  response.locals.failureMessage = 'Unable to save your profile. Please try again.';
  sendProfile(response, await saveProfile(request.auth.id, request.body));
});
