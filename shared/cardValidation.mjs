export function isValidCardNumber(cardNumber) {
  if (!/^\d{16}$/.test(cardNumber)) return false;
  let sum = 0;
  for (let index = 0; index < cardNumber.length; index += 1) {
    let digit = Number(cardNumber[cardNumber.length - 1 - index]);
    if (index % 2 === 1) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
  }
  return sum % 10 === 0;
}

export function isValidIndianMobileNumber(mobileNumber) {
  return /^[6-9]\d{9}$/.test(mobileNumber);
}

export function isValidAtmPin(pin) {
  return typeof pin === 'string' && /^\d{4}$/.test(pin);
}
