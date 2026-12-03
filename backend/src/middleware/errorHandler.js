const { ZodError } = require('zod');
const multer = require('multer');

class AppError extends Error {
  constructor(message, statusCode = 400, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
  }
}

function errorHandler(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: err.errors.map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      error: err.code === 'LIMIT_FILE_SIZE' ? 'File size exceeds 5MB limit' : err.message,
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err?.code === 'P2002') {
    return res.status(409).json({
      success: false,
      error: 'A record with this unique value already exists.',
    });
  }

  if (err?.code === 'P2025') {
    return res.status(404).json({
      success: false,
      error: 'Requested record not found.',
    });
  }

  console.error('[API Error]', err);
  res.status(err.statusCode || 500).json({
    success: false,
    error: err.message || 'Internal server error',
  });
}

module.exports = { AppError, errorHandler };
