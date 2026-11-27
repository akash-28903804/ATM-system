export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;
export const EMAIL_PATTERN = /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,63}$/i;
export const FULL_NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ .'-][\p{L}\p{M}]+)*$/u;

export function getPasswordRequirements(password = '') {
  return {
    minLength: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password)
  };
}

export function validateRegistrationInput(input = {}) {
  const details = input && typeof input === 'object' ? input : {};
  const name = typeof details.name === 'string' ? details.name.trim() : '';
  const username = typeof details.username === 'string' ? details.username.trim().toLowerCase() : '';
  const email = typeof details.email === 'string' ? details.email.trim().toLowerCase() : '';
  const password = typeof details.password === 'string' ? details.password : '';
  const confirmPassword = typeof details.confirmPassword === 'string' ? details.confirmPassword : '';
  const passwordRequirements = getPasswordRequirements(password);
  const errors = {};

  if (!name || name.length > 80 || !FULL_NAME_PATTERN.test(name)) {
    errors.name = 'Enter a valid full name using letters and normal name separators (up to 80 characters).';
  }
  if (!USERNAME_PATTERN.test(username)) {
    errors.username = 'Username must be 3–32 characters using letters, numbers, dots, underscores, or hyphens.';
  }
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (password.length > 128 || Object.values(passwordRequirements).some((satisfied) => !satisfied)) {
    errors.password = 'Password must be 8–128 characters and include an uppercase letter, a lowercase letter, a number, and a symbol.';
  }
  if (!confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (password !== confirmPassword) {
    errors.confirmPassword = 'Your passwords do not match.';
  }

  return {
    errors,
    values: { name, username, email, password, confirmPassword }
  };
}
