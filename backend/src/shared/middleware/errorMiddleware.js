export function handleError(error, _request, response, next) {
  if (response.headersSent) return next(error);
  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ message: 'Request body must contain valid JSON.' });
  }
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) {
    return response.status(error.status).json({ message: 'Invalid request.' });
  }
  console.error('Request failed:', _request.method, _request.path);
  response.status(500).json({ message: response.locals.failureMessage ?? 'Internal server error.' });
}
