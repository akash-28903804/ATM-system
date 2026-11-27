import { isValidCardNumber } from './cardValidation.mjs';
import { DEMO_CARDS } from './demoCard.mjs';

const NON_CARD_NUMBER_LINES = /\b(?:cvv|cvc|security|code|pin|mobile|phone|contact)\b/i;

function getOCRLines(ocrResult) {
  const rawLines = typeof ocrResult === 'string'
    ? ocrResult.split(/\r?\n/)
    : Array.isArray(ocrResult?.lines)
      ? ocrResult.lines
      : typeof ocrResult?.text === 'string'
        ? ocrResult.text.split(/\r?\n/)
        : [];

  return rawLines
    .map((line) => (typeof line === 'string' ? { text: line } : line))
    .filter((line) => typeof line?.text === 'string');
}

function normalizeDigitConfusions(value) {
  return value
    .normalize('NFKC')
    .replace(/[Oo]/g, '0')
    .replace(/[Il|]/g, '1');
}

function lineHeight(line) {
  const height = Number(line.bbox?.y1) - Number(line.bbox?.y0);
  return Number.isFinite(height) && height > 0 ? height : 0;
}

function findDemoCard(lines) {
  return lines
    .filter((line) => !NON_CARD_NUMBER_LINES.test(line.text))
    .map((line) => ({
      line,
      digits: normalizeDigitConfusions(line.text).replace(/\D/g, '')
    }))
    .filter(({ digits }) => digits.length === 16 && isValidCardNumber(digits))
    .map((candidate) => ({
      ...candidate,
      card: DEMO_CARDS.find(({ cardNumber }) => cardNumber === candidate.digits),
      height: lineHeight(candidate.line),
      confidence: Number.isFinite(candidate.line.confidence) ? candidate.line.confidence : 0
    }))
    .filter(({ card }) => card)
    .sort((left, right) => right.height - left.height || right.confidence - left.confidence)[0]?.card;
}

function normalizeName(value) {
  return value
    .normalize('NFKC')
    .toUpperCase()
    .replace(/0/g, 'O')
    .replace(/1/g, 'I')
    .replace(/[^A-Z]/g, '');
}

function parseExpiryDate(value) {
  const normalized = normalizeDigitConfusions(value);
  const separated = normalized.match(/(?:^|\D)(0[1-9]|1[0-2])\s*[\/\\.-]\s*(\d{2}|\d{4})(?:\D|$)/);
  const compact = normalized.replace(/\D/g, '');
  const match = separated
    || (/^(0[1-9]|1[0-2])(\d{2}|\d{4})$/.test(compact) ? compact.match(/^(0[1-9]|1[0-2])(\d{2}|\d{4})$/) : null);

  if (!match) return '';
  const year = match[2];
  return `${match[1]}/${year.length === 4 ? year.slice(-2) : year}`;
}

export function extractDemoCardDetails(ocrResult) {
  const lines = getOCRLines(ocrResult);
  const card = findDemoCard(lines);
  if (!card) return null;

  const cardholderName = lines.some((line) => (
    !NON_CARD_NUMBER_LINES.test(line.text)
      && normalizeName(line.text) === normalizeName(card.cardholderName)
  )) ? card.cardholderName : '';
  const expiryDate = lines.some((line) => (
    !NON_CARD_NUMBER_LINES.test(line.text)
      && parseExpiryDate(line.text) === card.expiryDate
  )) ? card.expiryDate : '';

  return {
    cardholderName,
    cardNumber: card.cardNumber,
    expiryDate
  };
}
