import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, requireRole } from '../middleware/auth.js';
import { UserModel } from '../models/user.js';

export const ownerProfileRouter = Router();
const ownerOnly = requireRole('pg_owner', 'Only PG Owners can access this profile.');
const profileFields = 'name email phoneNumber city businessName businessAddress alternatePhoneNumber -_id';
const validationMessages = {
  name: 'Name is required and must be at most 100 characters.',
  phoneNumber: 'Enter a valid phone number containing 7 to 15 digits.',
  city: 'City must be at most 100 characters.',
  businessName: 'Business name must be at most 120 characters.',
  businessAddress: 'Business address must be at most 300 characters.',
  alternatePhoneNumber: 'Alternate phone number must contain 7 to 15 digits or be blank.',
};

function activeOwner(id) {
  return { _id: id, role: 'pg_owner', accountStatus: 'active' };
}

function sendProfile(response, user) {
  if (!user) {
    return response.status(401).json({ message: 'Session expired or invalid. Please log in.' });
  }
  return response.json({
    profile: {
      name: user.name,
      email: user.email,
      phoneNumber: user.phoneNumber,
      city: user.city ?? '',
      businessName: user.businessName ?? '',
      businessAddress: user.businessAddress ?? '',
      alternatePhoneNumber: user.alternatePhoneNumber ?? '',
    },
  });
}

ownerProfileRouter.get('/', authenticate, ownerOnly, async (request, response) => {
  const user = await UserModel.findOne(activeOwner(request.auth.id)).select(profileFields);
  sendProfile(response, user);
});

ownerProfileRouter.patch('/', authenticate, ownerOnly, async (request, response) => {
  const body = request.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
    return response.status(400).json({ message: 'Provide at least one profile field to update.' });
  }

  const updates = {};
  for (const [field, value] of Object.entries(body)) {
    if (!Object.hasOwn(validationMessages, field)) {
      return response.status(400).json({ message: 'You can update only editable owner profile fields.' });
    }
    if (typeof value !== 'string') {
      return response.status(400).json({ message: validationMessages[field] });
    }
    updates[field] = value;
  }

  try {
    const user = await UserModel.findOneAndUpdate(
      activeOwner(request.auth.id),
      { $set: updates },
      { new: true, runValidators: true },
    ).select(profileFields);
    sendProfile(response, user);
  } catch (error) {
    if (!(error instanceof mongoose.Error.ValidationError)) throw error;
    const messages = Object.keys(validationMessages)
      .filter((field) => error.errors[field])
      .map((field) => validationMessages[field]);
    response.status(400).json({ message: messages.join(' ') || 'Enter valid profile details.' });
  }
});
