import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import atmRoutes from '../src/routes/atmRoutes.js';
import cardRoutes from '../src/routes/cardRoutes.js';
import { errorHandler, notFound } from '../src/middleware/errorHandler.js';

test('ATM card authentication paths reach app-auth middleware, not the 404 handler', async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/atm', atmRoutes);
  app.use('/api/cards', cardRoutes);
  app.use(notFound);
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    for (const path of ['/api/atm/verify-card', '/api/atm/authenticate']) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardNumber: '4111111111111111', pin: '1234' })
      });
      assert.equal(response.status, 401, `${path} should reach app-auth middleware, not the 404 handler`);
      assert.equal((await response.json()).error.code, 'UNAUTHORIZED');
    }

    const imageUpload = await fetch(`http://127.0.0.1:${server.address().port}/api/cards/verify-image`, {
      method: 'POST',
      headers: { 'Content-Type': 'image/jpeg' },
      body: Buffer.from([0xff, 0xd8, 0xff])
    });
    assert.equal(imageUpload.status, 401, 'image endpoint should require an authenticated application session');

    const unknownRoute = await fetch(`http://127.0.0.1:${server.address().port}/api/atm/not-a-route`, {
      method: 'POST'
    });
    assert.equal(unknownRoute.status, 404);
    assert.equal((await unknownRoute.json()).error.code, 'NOT_FOUND');
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
