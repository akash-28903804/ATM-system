import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { requireHttps } from '../src/middleware/requireHttps.js';

test('production API rejects HTTP and accepts HTTPS reported by a trusted proxy', async (t) => {
  const previousEnvironment = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';

  const app = express();
  app.set('trust proxy', 1);
  app.use(requireHttps);
  app.get('/health', (_req, res) => res.json({ status: 'ok' }));

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(async () => {
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  });

  const origin = `http://127.0.0.1:${server.address().port}`;
  const insecure = await fetch(`${origin}/health`);
  assert.equal(insecure.status, 426);
  assert.equal((await insecure.json()).error.code, 'HTTPS_REQUIRED');

  const secure = await fetch(`${origin}/health`, {
    headers: { 'X-Forwarded-Proto': 'https' }
  });
  assert.equal(secure.status, 200);
  assert.deepEqual(await secure.json(), { status: 'ok' });

  process.env.NODE_ENV = 'development';
  const local = await fetch(`${origin}/health`);
  assert.equal(local.status, 200);
});
