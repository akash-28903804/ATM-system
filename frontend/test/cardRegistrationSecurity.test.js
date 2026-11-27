import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolveApiBaseUrl } from '../src/services/apiUrl.js';

const cardRegistrationPage = await readFile(
  fileURLToPath(new URL('../src/pages/AddCardPage.jsx', import.meta.url)),
  'utf8'
);
const atmAuthenticationPage = await readFile(
  fileURLToPath(new URL('../src/pages/ATMAuthenticationPage.jsx', import.meta.url)),
  'utf8'
);
const changePinPage = await readFile(
  fileURLToPath(new URL('../src/pages/ChangePinPage.jsx', import.meta.url)),
  'utf8'
);

test('ATM card registration does not request browser payment autofill', () => {
  assert.doesNotMatch(cardRegistrationPage, /autoComplete="cc-(?:name|number|exp)"/);
  assert.match(cardRegistrationPage, /<form[^>]*autoComplete="off"/);
  for (const fieldId of ['atm-holder-field', 'atm-identifier-field', 'atm-contact-field', 'atm-validity-field', 'atm-access-code-field']) {
    const field = cardRegistrationPage.match(new RegExp(`<input[^>]*id="${fieldId}"[^>]*>`))?.[0];
    assert.ok(field, `expected rendered input ${fieldId}`);
    assert.match(field, /name="atm|name="registeredPhone/);
    assert.match(field, /autoComplete="off"/);
  }
  assert.match(cardRegistrationPage, /id="atm-identifier-field"[^>]*inputMode="numeric"[^>]*minLength=\{16\}[^>]*maxLength=\{16\}[^>]*pattern="\[0-9\]\{16\}"/);
  assert.match(cardRegistrationPage, /id="atm-access-code-field"[^>]*inputMode="numeric"[^>]*autoComplete="off"[^>]*type="password"[^>]*minLength=\{4\}[^>]*maxLength=\{4\}[^>]*pattern="\[0-9\]\{4\}"/);
  assert.match(cardRegistrationPage, /ATM PIN must contain exactly 4 digits/);
  assert.match(cardRegistrationPage, /4-digit ATM PIN/);
  assert.match(cardRegistrationPage, /placeholder="Enter your 4-digit PIN"/);
  assert.match(cardRegistrationPage, /id="atm-contact-field"[^>]*type="tel"[^>]*inputMode="numeric"/);
  assert.doesNotMatch(atmAuthenticationPage, /autoComplete="cc-number"/);
  assert.match(atmAuthenticationPage, /id="atm-pin"/);
  assert.match(atmAuthenticationPage, /minLength=\{4\}/);
  assert.match(atmAuthenticationPage, /maxLength=\{4\}/);
  assert.match(atmAuthenticationPage, /pattern="\[0-9\]\{4\}"/);
  assert.match(atmAuthenticationPage, /4-digit ATM PIN/);
  assert.match(atmAuthenticationPage, /placeholder="Enter your 4-digit PIN"/);
  assert.match(atmAuthenticationPage, /ATM PIN must contain exactly 4 digits/);
  assert.match(changePinPage, /maxLength=\{4\}/);
  assert.match(changePinPage, /ATM PIN must contain exactly 4 digits/);
});

test('production API URLs require HTTPS while local development stays HTTP-compatible', () => {
  assert.equal(resolveApiBaseUrl('', { isProduction: false, pageOrigin: 'http://localhost:5173' }), '/api');
  assert.equal(
    resolveApiBaseUrl('http://localhost:4000', { isProduction: false, pageOrigin: 'http://localhost:5173' }),
    'http://localhost:4000/api'
  );
  assert.equal(
    resolveApiBaseUrl('/api', { isProduction: true, pageOrigin: 'https://atm.example.com' }),
    '/api'
  );
  assert.equal(
    resolveApiBaseUrl('https://api.example.com', { isProduction: true, pageOrigin: 'https://atm.example.com' }),
    'https://api.example.com/api'
  );
  assert.throws(
    () => resolveApiBaseUrl('http://api.example.com', { isProduction: true, pageOrigin: 'https://atm.example.com' }),
    /API must use HTTPS/
  );
  assert.throws(
    () => resolveApiBaseUrl('', { isProduction: true, pageOrigin: 'http://atm.example.com' }),
    /application must be served over HTTPS/
  );
});
