export function requireHttps(req, res, next) {
  if (process.env.NODE_ENV !== 'production' || req.secure) {
    return next();
  }

  return res.status(426).json({
    error: {
      code: 'HTTPS_REQUIRED',
      message: 'HTTPS is required for production API requests.'
    }
  });
}
