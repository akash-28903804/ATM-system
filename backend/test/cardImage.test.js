import test from 'node:test';
import assert from 'node:assert/strict';
import { validateCardImage } from '../src/services/cardImageValidation.js';

test('accepts supported image signatures only when MIME types match', () => {
  assert.deepEqual(validateCardImage(Buffer.from([0xff, 0xd8, 0xff]), 'image/jpeg'), {
    contentType: 'image/jpeg',
    sizeBytes: 3
  });
  assert.doesNotThrow(() => validateCardImage(
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    'image/png'
  ));
  assert.doesNotThrow(() => validateCardImage(
    Buffer.from('RIFF0000WEBP'),
    'image/webp'
  ));
  assert.throws(() => validateCardImage(Buffer.from('not an image'), 'image/jpeg'), {
    code: 'UNSUPPORTED_CARD_IMAGE'
  });
  assert.throws(() => validateCardImage(Buffer.from([0xff, 0xd8, 0xff]), 'image/png'), {
    code: 'UNSUPPORTED_CARD_IMAGE'
  });
});

test('rejects empty and oversized image bodies', () => {
  assert.throws(() => validateCardImage(Buffer.alloc(0), 'image/jpeg'), {
    code: 'INVALID_CARD_IMAGE'
  });
  assert.throws(() => validateCardImage(Buffer.alloc(5 * 1024 * 1024 + 1), 'image/jpeg'), {
    code: 'CARD_IMAGE_TOO_LARGE'
  });
});
