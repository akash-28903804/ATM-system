export const DEMO_CARDS = Object.freeze([
  Object.freeze({
    cardNumber: '5412751234123452',
    cardholderName: 'DEMO USER',
    expiryDate: '12/29'
  }),
  Object.freeze({
    cardNumber: '4000000000000002',
    cardholderName: 'ALEX MORGAN',
    expiryDate: '12/35'
  }),
  Object.freeze({
    cardNumber: '9999990000000006',
    cardholderName: 'JANE DOE',
    expiryDate: '11/34'
  })
]);

export const DEMO_CARD = DEMO_CARDS[0];
export const DEMO_CARD_NUMBERS = Object.freeze(DEMO_CARDS.map(({ cardNumber }) => cardNumber));
export const DEMO_CARD_NUMBER = DEMO_CARD.cardNumber;
export const LEGACY_SEEDED_DEMO_CARD_NUMBER = DEMO_CARDS[1].cardNumber;
