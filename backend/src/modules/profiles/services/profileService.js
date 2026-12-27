import { findStudent, updateStudent } from '../../users/repositories/studentProfileRepository.js';

const editableFields = ['name', 'phoneNumber', 'collegeName', 'city'];
const validationMessages = {
  name: 'Name is required and must be at most 100 characters.',
  phoneNumber: 'Enter a valid phone number containing 7 to 15 digits.',
  collegeName: 'College name must be at most 120 characters.',
  city: 'City must be at most 100 characters.',
};

function formatProfile(user) {
  if (!user) return { expired: true };
  const { name, email, phoneNumber, collegeName = '', city = '' } = user;
  return { profile: { name, email, phoneNumber, collegeName, city } };
}

export async function getProfile(id) {
  return formatProfile(await findStudent(id));
}

export async function saveProfile(id, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
    return { invalid: 'Provide at least one profile field to update.' };
  }

  const updates = {};
  for (const [field, value] of Object.entries(body)) {
    const editableField = editableFields.find((allowed) => allowed === field);
    if (!editableField) {
      return { invalid: 'You can update only your name, phone number, college name, and city.' };
    }
    if (typeof value !== 'string') {
      return { invalid: validationMessages[editableField] };
    }
    updates[editableField] = value;
  }

  const { user, invalidFields } = await updateStudent(id, updates);
  if (invalidFields) {
    const messages = editableFields.filter((field) => invalidFields.includes(field)).map((field) => validationMessages[field]);
    return { invalid: messages.join(' ') || 'Enter valid profile details.' };
  }
  return formatProfile(user);
}
