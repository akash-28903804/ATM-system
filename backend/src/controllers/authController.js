import { login, register } from '../services/authService.js';
import AppError from '../services/AppError.js';
import AtmSession from '../models/AtmSession.js';
import { endAtmSessionByToken, endUserAtmSession, hashSessionToken } from '../services/atmSessionService.js';

const COOKIE_PATH = '/api';

export async function createAccount(req, res, next) {
  try {
    const user = await register(req.body);
    res.status(201).json({ user, message: 'Your account has been created.' });
  } catch (error) {
    next(error);
  }
}

function accessCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: COOKIE_PATH,
    maxAge: Number(process.env.APP_SESSION_MINUTES || 30) * 60_000
  };
}

function clearSessionCookies(res) {
  const options = {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: COOKIE_PATH
  };
  res.clearCookie('atm_access', options);
  res.clearCookie('atm_session', options);
}

export async function createSession(req, res, next) {
  try {
    const { username, password } = req.body ?? {};
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(String(username ?? '').trim())
      || typeof password !== 'string'
      || password.length < 1
      || password.length > 128) {
      throw new AppError(400, 'Enter a valid username and password.', 'INVALID_LOGIN_INPUT');
    }
    const result = await login({ username, password });
    const minutes = Number(process.env.APP_SESSION_MINUTES || 30);
    await endAtmSessionByToken(req.cookies?.atm_session);
    res.clearCookie('atm_session', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: COOKIE_PATH
    });
    res.cookie('atm_access', result.token, accessCookieOptions());
    res.json({ user: result.user, expiresIn: minutes * 60 });
  } catch (error) {
    next(error);
  }
}

export async function getCurrentUser(req, res, next) {
  try {
    const rawToken = req.cookies?.atm_session;
    let atmSession = null;
    if (rawToken) {
      const session = await AtmSession.findOne({
        sessionTokenHash: hashSessionToken(rawToken),
        userId: req.auth.userId,
        status: 'active',
        expiresAt: { $gt: new Date() }
      }).select('expiresAt');
      if (session) atmSession = { expiresAt: session.expiresAt };
    }
    res.json({
      user: {
        id: String(req.auth.user._id),
        username: req.auth.user.username,
        name: req.auth.user.name,
        email: req.auth.user.email
      },
      atmSession
    });
  } catch (error) {
    next(error);
  }
}

export async function destroySession(req, res, next) {
  try {
    await endUserAtmSession(req.auth.userId, req.cookies?.atm_session);
    clearSessionCookies(res);
    res.json({ message: 'You have been signed out.' });
  } catch (error) {
    next(error);
  }
}
