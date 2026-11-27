export function notFound(_req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'The requested endpoint was not found.' } });
}

export function errorHandler(error, _req, res, _next) {
  if (error.code === 11000) {
    return res.status(409).json({
      error: { code: 'DUPLICATE_REQUEST', message: 'This request has already been processed.' }
    });
  }

  const databaseUnavailable = [
    'MongooseServerSelectionError',
    'MongoServerSelectionError',
    'MongoNetworkError',
    'MongoNetworkTimeoutError',
    'MongoNotConnectedError',
    'MongoTopologyClosedError'
  ].includes(error.name);
  const status = databaseUnavailable ? 503 : Number.isInteger(error.status) ? error.status : 500;
  if (status >= 500) {
    console.error('[api] Request failed', {
      method: _req.method,
      path: _req.path,
      status,
      errorType: error.name || 'Error'
    });
  }

  return res.status(status).json({
    error: {
      code: databaseUnavailable ? 'SERVICE_UNAVAILABLE' : status >= 500 ? 'INTERNAL_ERROR' : error.code || 'REQUEST_FAILED',
      message: databaseUnavailable
        ? 'The service is temporarily unavailable. Please try again shortly.'
        : status >= 500
          ? 'A server error occurred. Please try again.'
          : error.message
    }
  });
}
