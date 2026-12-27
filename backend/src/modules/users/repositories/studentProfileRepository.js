import mongoose from 'mongoose';
import { UserModel } from '../models/User.js';

const profileFields = 'name email phoneNumber collegeName city';
const activeStudent = (id) => ({ _id: id, role: 'student', accountStatus: 'active' });

export function findStudent(id) {
  return UserModel.findOne(activeStudent(id)).select(profileFields);
}

export async function updateStudent(id, updates) {
  try {
    const user = await UserModel.findOneAndUpdate(
      activeStudent(id), { $set: updates }, { new: true, runValidators: true },
    ).select(profileFields);
    return { user };
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      return { invalidFields: Object.keys(error.errors) };
    }
    throw error;
  }
}
