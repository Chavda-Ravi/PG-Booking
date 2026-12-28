import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, requireRole } from '../middleware/auth.js';
import { UserModel } from '../models/user.js';

export const studentProfileRouter = Router();
const studentOnly = requireRole('student', 'Only Students can access this profile.');
const editableFields = ['name', 'phoneNumber', 'collegeName', 'city'];
const validationMessages = {
  name: 'Name is required and must be at most 100 characters.',
  phoneNumber: 'Enter a valid phone number containing 7 to 15 digits.',
  collegeName: 'College name must be at most 120 characters.',
  city: 'City must be at most 100 characters.',
};
const profileFields = 'name email phoneNumber collegeName city';

function formatProfile(user) {
  const { name, email, phoneNumber, collegeName = '', city = '' } = user;
  return { name, email, phoneNumber, collegeName, city };
}

studentProfileRouter.get('/', authenticate, studentOnly, async (request, response) => {
  try {
    const user = await UserModel.findOne({ _id: request.auth.id, role: 'student', accountStatus: 'active' })
      .select(profileFields);
    if (!user) {
      response.status(401).json({ message: 'Session expired or invalid. Please log in.' });
      return;
    }
    response.json({ profile: formatProfile(user) });
  } catch {
    response.status(500).json({ message: 'Unable to load your profile. Please try again.' });
  }
});

studentProfileRouter.patch('/', authenticate, studentOnly, async (request, response) => {
  const body = request.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
    response.status(400).json({ message: 'Provide at least one profile field to update.' });
    return;
  }

  const updates = {};
  for (const [field, value] of Object.entries(body)) {
    const editableField = editableFields.find((allowed) => allowed === field);
    if (!editableField) {
      response.status(400).json({ message: 'You can update only your name, phone number, college name, and city.' });
      return;
    }
    if (typeof value !== 'string') {
      response.status(400).json({ message: validationMessages[editableField] });
      return;
    }
    updates[editableField] = value;
  }

  try {
    const user = await UserModel.findOneAndUpdate(
      { _id: request.auth.id, role: 'student', accountStatus: 'active' },
      { $set: updates },
      { new: true, runValidators: true },
    ).select(profileFields);
    if (!user) {
      response.status(401).json({ message: 'Session expired or invalid. Please log in.' });
      return;
    }
    response.json({ profile: formatProfile(user) });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const messages = editableFields.filter((field) => error.errors[field]).map((field) => validationMessages[field]);
      response.status(400).json({ message: messages.join(' ') || 'Enter valid profile details.' });
      return;
    }
    response.status(500).json({ message: 'Unable to save your profile. Please try again.' });
  }
});
