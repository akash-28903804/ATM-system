import {
  addCard,
  beginMobileVerification,
  changeCardPin,
  getMyCard,
  verifyMobileOtp
} from '../services/cardManagementService.js';
import Card from '../models/Card.js';
import AppError from '../services/AppError.js';
import { validateCardImage } from '../services/cardImageValidation.js';

export async function createCard(req, res, next) {
  try {
    const card = await addCard(req.auth.userId, req.body);
    res.status(201).json({ card, message: 'Your ATM card has been registered.' });
  } catch (error) {
    next(error);
  }
}

export async function readMyCard(req, res, next) {
  try {
    res.json({ card: await getMyCard(req.auth.userId) });
  } catch (error) {
    next(error);
  }
}

export async function requestMobileOtp(req, res, next) {
  try {
    const result = await beginMobileVerification(req.auth.userId, req.body?.mobileNumber);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function resendMobileOtp(req, res, next) {
  try {
    const result = await beginMobileVerification(req.auth.userId, req.body?.mobileNumber);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function verifyMobile(req, res, next) {
  try {
    const result = await verifyMobileOtp(req.auth.userId, req.body?.otp);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function updatePin(req, res, next) {
  try {
    const { currentPin, newPin } = req.body ?? {};
    if (!req.auth.cardId) {
      throw new AppError(403, 'An active ATM session is required to change your PIN.', 'ATM_SESSION_REQUIRED');
    }
    await changeCardPin(req.auth.userId, req.auth.cardId, currentPin, newPin);
    res.json({ message: 'Your ATM PIN has been changed.' });
  } catch (error) {
    next(error);
  }
}

export async function inspectCardImage(req, res, next) {
  try {
    const imageMetadata = validateCardImage(req.body, req.get('Content-Type')?.split(';')[0]);
    const card = await Card.findOne({ userId: req.auth.userId }).select('_id');
    if (!card) throw new AppError(404, 'Register an ATM card before submitting an image.', 'CARD_NOT_FOUND');
    res.status(202).json({
      accepted: true,
      imageStored: false,
      ownershipVerified: false,
      ...imageMetadata,
      message: 'The image was checked in memory and discarded. It does not prove card ownership; continue with your card number and PIN.'
    });
  } catch (error) {
    next(error);
  }
}
