export function errorHandler(error, _request, response, _next) {
  const status = Number(error.status) || 500;

  if (status >= 500) {
    console.error(error.cause ? 'Database API error:' : 'Unhandled API error:', error.message);
  }

  response.status(status).json({
    success: false,
    error: {
      message: error.publicMessage || (status >= 500 ? 'An unexpected server error occurred.' : error.message),
      ...(status < 500 && error.details ? { details: error.details } : {}),
    },
  });
}
