import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import AppError from './AppError.js';
import { validateRegistrationInput } from '../../../shared/registrationValidation.mjs';

export function validateRegistration(input) {
  const { errors, values } = validateRegistrationInput(input);
  const errorCodes = {
    name: 'INVALID_NAME',
    username: 'INVALID_USERNAME',
    email: 'INVALID_EMAIL',
    password: 'WEAK_PASSWORD',
    confirmPassword: 'PASSWORD_MISMATCH'
  };

  for (const field of ['name', 'username', 'email', 'password', 'confirmPassword']) {
    if (errors[field]) {
      throw new AppError(400, errors[field], errorCodes[field]);
    }
  }

  return {
    name: values.name,
    username: values.username,
    email: values.email,
    password: values.password
  };
}

export async function register(input) {
  const details = validateRegistration(input);
  const existingUser = await User.findOne({
    $or: [{ username: details.username }, { email: details.email }]
  }).select('username email');

  if (existingUser?.username === details.username) {
    throw new AppError(409, 'That username is already in use.', 'USERNAME_TAKEN');
  }
  if (existingUser?.email === details.email) {
    throw new AppError(409, 'An account with that email address already exists.', 'EMAIL_TAKEN');
  }

  try {
    const user = await User.create({
      name: details.name,
      username: details.username,
      email: details.email,
      passwordHash: await bcrypt.hash(details.password, 12)
    });
    return {
      id: String(user._id),
      username: user.username,
      name: user.name,
      email: user.email
    };
  } catch (error) {
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern ?? {})[0];
      if (duplicateField === 'username') {
        throw new AppError(409, 'That username is already in use.', 'USERNAME_TAKEN');
      }
      if (duplicateField === 'email') {
        throw new AppError(409, 'An account with that email address already exists.', 'EMAIL_TAKEN');
      }
      throw new AppError(409, 'An account with those details already exists.', 'ACCOUNT_EXISTS');
    }
    throw error;
  }
}

export async function login({ username, password }) {
  const user = await User.findOne({
    username: String(username).trim().toLowerCase(),
    status: 'active'
  }).select('+passwordHash');
  const passwordHash = user?.passwordHash;
  const hasValidPasswordHash = typeof passwordHash === 'string'
    && /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(passwordHash);
  if (!user || !hasValidPasswordHash || !(await bcrypt.compare(String(password), passwordHash))) {
    throw new AppError(401, 'Username or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  const token = jwt.sign(
    { userId: String(user._id) },
    process.env.JWT_SECRET,
    { expiresIn: `${Number(process.env.APP_SESSION_MINUTES || 30)}m` }
  );
  return {
    token,
    user: { id: String(user._id), username: user.username, name: user.name, email: user.email }
  };
}
