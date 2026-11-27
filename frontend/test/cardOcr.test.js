import test from 'node:test';
import assert from 'node:assert/strict';
import { extractDemoCardDetails } from '../../shared/cardOcr.mjs';
import { isValidCardNumber } from '../../shared/cardValidation.mjs';
import { DEMO_CARD, DEMO_CARD_NUMBERS } from '../../shared/demoCard.mjs';

test('recognizes the DEMO BANK card with OCR spacing and character confusions', () => {
  const line = (text, height) => ({
    text,
    confidence: 96,
    bbox: { x0: 0, y0: 0, x1: 500, y1: height }
  });
  const details = extractDemoCardDetails({
    lines: [
      line('DEMO BANK', 15),
      line('DEMO USER', 30),
      line('small decorative text 9999990000000006', 8),
      line('54I2 75I2 34I2 3452', 30),
      line('l2 / 29', 18)
    ]
  });

  assert.deepEqual(details, {
    cardholderName: DEMO_CARD.cardholderName,
    cardNumber: DEMO_CARD.cardNumber,
    expiryDate: DEMO_CARD.expiryDate
  });
});

test('returns only matched fields when the demo PAN is recognized but a field is unclear', () => {
  const details = extractDemoCardDetails({
    lines: [
      { text: 'DEMO BANK', bbox: { x0: 0, y0: 0, x1: 400, y1: 15 } },
      { text: '5412751234123452', bbox: { x0: 0, y0: 20, x1: 400, y1: 48 } },
      { text: '12/29', bbox: { x0: 0, y0: 50, x1: 100, y1: 66 } }
    ]
  });

  assert.deepEqual(details, {
    cardholderName: '',
    cardNumber: DEMO_CARD.cardNumber,
    expiryDate: DEMO_CARD.expiryDate
  });
});

test('extracts only supported fields from the known fictional demo card', () => {
  assert.deepEqual(extractDemoCardDetails(
    'NORTHSTAR DEMO\nALEX MORGAN\n4000 0000 0000 0002\n12/2035\nCVV 123\nSECURITY CODE 456'
  ), {
    cardholderName: 'ALEX MORGAN',
    cardNumber: DEMO_CARD_NUMBERS[1],
    expiryDate: '12/35'
  });
});

test('rejects card images that do not contain the configured demo number', () => {
  assert.equal(extractDemoCardDetails('JANE DOE\n4111 1111 1111 1111\n12/35'), null);
});

test('accepts the separate synthetic scanner demo card', () => {
  assert.equal(isValidCardNumber(DEMO_CARD_NUMBERS[2]), true);
  assert.deepEqual(extractDemoCardDetails('JANE DOE\n9999 9900 0000 0006\n11/2034'), {
    cardholderName: 'JANE DOE',
    cardNumber: DEMO_CARD_NUMBERS[2],
    expiryDate: '11/34'
  });
});

test('does not extract mobile numbers, PINs, or security-code fields', () => {
  const details = extractDemoCardDetails(
    'ALEX MORGAN\n4000 0000 0000 0002\n12/35\nMOBILE 9876543210\nPIN 1234\nCVC 123'
  );
  assert.deepEqual(Object.keys(details).sort(), ['cardNumber', 'cardholderName', 'expiryDate']);
  assert.equal(details.cardNumber, DEMO_CARD_NUMBERS[1]);
});

test('does not treat PIN, mobile, or security-code lines as a name or expiry', () => {
  assert.deepEqual(extractDemoCardDetails(
    '4000 0000 0000 0002\nPIN\nMOBILE 12/32\nCVV 12/34\nCVC 10/31\nSECURITY CODE 11/33'
  ), {
    cardholderName: '',
    cardNumber: DEMO_CARD_NUMBERS[1],
    expiryDate: ''
  });
});
