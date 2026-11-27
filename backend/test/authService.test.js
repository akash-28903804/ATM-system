import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../src/models/User.js';
import { login } from '../src/services/authService.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

const TEST_SECRET = 'test-only-jwt-secret-with-enough-length';
const TEST_PASSWORD = 'CorrectHorse1!';
const TEST_USER = {
  _id: '507f1f77bcf86cd799439011',
  username: 'test.user',
  name: 'Test User',
  email: 'test@example.test'
};
const TEST_PASSWORD_HASH = await bcrypt.hash(TEST_PASSWORD, 4);

async function withUserLookup(user, callback) {
  const originalFindOne = User.findOne;
  User.findOne = (filter) => ({
    select: async (projection) => {
      assert.deepEqual(filter, { username: TEST_USER.username, status: 'active' });
      assert.equal(projection, '+passwordHash');
      return user;
    }
  });

  try {
    return await callback();
  } finally {
    User.findOne = originalFindOne;
  }
}

test('login verifies bcrypt credentials and issues a signed application token', async () => {
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = TEST_SECRET;

  try {
    await withUserLookup({ ...TEST_USER, passwordHash: TEST_PASSWORD_HASH }, async () => {
      const result = await login({ username: ` ${TEST_USER.username} `, password: TEST_PASSWORD });

      assert.deepEqual(result.user, {
        id: TEST_USER._id,
        username: TEST_USER.username,
        name: TEST_USER.name,
        email: TEST_USER.email
      });
      assert.equal(jwt.verify(result.token, TEST_SECRET).userId, TEST_USER._id);
    });
  } finally {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test('login rejects wrong passwords and missing or malformed stored hashes as invalid credentials', async () => {
  await withUserLookup({ ...TEST_USER, passwordHash: TEST_PASSWORD_HASH }, async () => {
    await assert.rejects(
      login({ username: TEST_USER.username, password: 'WrongPassword1!' }),
      { status: 401, code: 'INVALID_CREDENTIALS' }
    );
  });

  for (const passwordHash of [undefined, 'not-a-bcrypt-hash']) {
    await withUserLookup({ ...TEST_USER, passwordHash }, async () => {
      await assert.rejects(
        login({ username: TEST_USER.username, password: TEST_PASSWORD }),
        { status: 401, code: 'INVALID_CREDENTIALS' }
      );
    });
  }
});

test('error handler reports database outages without logging or returning sensitive error details', () => {
  const secretDetail = 'password=Sensitive1! jwt=private-token';
  const error = Object.assign(new Error(secretDetail), { name: 'MongooseServerSelectionError' });
  const response = {
    status(status) {
      this.statusCode = status;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
  const logs = [];
  const originalConsoleError = console.error;
  console.error = (...values) => logs.push(values);

  try {
    errorHandler(error, { method: 'POST', path: '/api/auth/login' }, response, () => {});
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.body.error, {
    code: 'SERVICE_UNAVAILABLE',
    message: 'The service is temporarily unavailable. Please try again shortly.'
  });
  assert.equal(JSON.stringify(logs).includes(secretDetail), false);
});
