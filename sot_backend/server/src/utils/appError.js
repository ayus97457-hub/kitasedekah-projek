/**
 * Custom Error class untuk error operasional API dengan HTTP status code & error code semantik.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', details = []) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = Array.isArray(details) ? details : [details];
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
