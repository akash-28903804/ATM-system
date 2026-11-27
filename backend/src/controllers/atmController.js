import AppError from '../services/AppError.js';
import { authenticateCard, endUserAtmSession } from '../services/atmSessionService.js';
import { isValidAtmPin, isValidCardNumber } from '../services/cardValidation.js';

function atmCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api',
    maxAge: Number(process.env.ATM_SESSION_MINUTES || 10) * 60_000
  };
}

export async function createAtmSession(req, res, next) {
  try {
    const { cardNumber, pin } = req.body ?? {};
    if (!isValidCardNumber(String(cardNumber ?? ''))) {
      throw new AppError(400, 'Enter a valid 16-digit ATM card number.', 'INVALID_CARD_NUMBER');
    }
    if (!isValidAtmPin(pin)) {
      throw new AppError(400, 'ATM PIN must contain exactly 4 digits.', 'INVALID_ATM_PIN');
    }

    const result = await authenticateCard({ userId: req.auth.userId, cardNumber, pin });
    res.cookie('atm_session', result.token, atmCookieOptions());
    res.json({ expiresAt: result.expiresAt, account: result.account });
  } catch (error) {
    next(error);
  }
}

export async function endAtmSession(req, res, next) {
  try {
    await endUserAtmSession(req.auth.userId, req.cookies?.atm_session);
    res.clearCookie('atm_session', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/api'
    });
    res.json({ message: 'ATM session ended.' });
  } catch (error) {
    next(error);
  }
}
