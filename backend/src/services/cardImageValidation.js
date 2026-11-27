import AppError from './AppError.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const signatures = new Map([
  ['image/jpeg', (image) => image.length >= 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff],
  ['image/png', (image) => image.length >= 8 && image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ['image/webp', (image) => image.length >= 12 && image.toString('ascii', 0, 4) === 'RIFF' && image.toString('ascii', 8, 12) === 'WEBP']
]);

export function validateCardImage(image, contentType) {
  if (!Buffer.isBuffer(image) || image.length === 0) {
    throw new AppError(400, 'Choose a valid ATM card image to submit.', 'INVALID_CARD_IMAGE');
  }
  if (image.length > MAX_IMAGE_BYTES) {
    throw new AppError(413, 'ATM card images must be 5 MB or smaller.', 'CARD_IMAGE_TOO_LARGE');
  }
  const hasValidSignature = signatures.get(contentType)?.(image);
  if (!hasValidSignature) {
    throw new AppError(400, 'Use a valid JPG, PNG, or WebP ATM card image.', 'UNSUPPORTED_CARD_IMAGE');
  }
  return { contentType, sizeBytes: image.length };
}
