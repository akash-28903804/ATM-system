import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  createCard,
  inspectCardImage,
  readMyCard,
  requestMobileOtp,
  resendMobileOtp,
  updatePin,
  verifyMobile
} from '../controllers/cardController.js';
import { requireAppAuth, requireAuth } from '../middleware/auth.js';

const router = Router();
const otpLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10 });
const imageUploadLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10 });

router.post('/add', requireAppAuth, createCard);
router.get('/my-card', requireAppAuth, readMyCard);
router.post(
  '/verify-image',
  requireAppAuth,
  imageUploadLimiter,
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' }),
  inspectCardImage
);
router.post('/verify-mobile', requireAppAuth, otpLimiter, requestMobileOtp);
router.post('/verify-otp', requireAppAuth, otpLimiter, verifyMobile);
router.post('/resend-otp', requireAppAuth, otpLimiter, resendMobileOtp);
router.put('/change-pin', requireAuth, updatePin);

export default router;
