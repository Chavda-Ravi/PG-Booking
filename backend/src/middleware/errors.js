import { STATUS_CODES } from 'node:http';

export function handleNotFound(_request, response) {
  response.status(404).json({ message: 'Route not found.' });
}

export function handleError(error, _request, response, next) {
  if (response.headersSent) {
    return next(error);
  }

  if (error instanceof SyntaxError && 'body' in error) {
    return response.status(400).json({ message: 'Request body must contain valid JSON.' });
  }

  // Preserve client errors from Express (e.g. body size limits) without echoing input.
  const status = error.status ?? error.statusCode;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return response.status(status).json({ message: STATUS_CODES[status] ?? 'Bad Request' });
  }

  response.status(500).json({ message: 'Internal server error.' });
}
