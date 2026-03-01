/**
 * Error handling utilities for RoadWatch
 */

class RoadWatchError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.timestamp = new Date().toISOString();
  }
}

export class ValidationError extends RoadWatchError {
  constructor(message, details = {}) {
    super(message, 400, 'VALIDATION_ERROR');
    this.details = details;
  }
}

export class AuthenticationError extends RoadWatchError {
  constructor(message = 'Authentication required') {
    super(message, 401, 'AUTH_ERROR');
  }
}

export class AuthorizationError extends RoadWatchError {
  constructor(message = 'Insufficient permissions') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class NotFoundError extends RoadWatchError {
  constructor(resource = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

export class ConflictError extends RoadWatchError {
  constructor(message = 'Resource already exists') {
    super(message, 409, 'CONFLICT');
  }
}

export class RateLimitError extends RoadWatchError {
  constructor(retryAfter = 60) {
    const message = `Too many requests. Retry after ${retryAfter} seconds`;
    super(message, 429, 'RATE_LIMIT');
    this.retryAfter = retryAfter;
  }
}

/**
 * Log errors with context
 */
export const logError = (error, context = {}) => {
  const errorLog = {
    timestamp: new Date().toISOString(),
    message: error.message,
    code: error.code || 'UNKNOWN',
    statusCode: error.statusCode || 500,
    context,
    stack: process.env.NODE_ENV === 'development' ? error.stack : undefined,
  };

  console.error('[RoadWatch Error]', JSON.stringify(errorLog, null, 2));
  return errorLog;
};

/**
 * API response formatter
 */
export const formatApiResponse = (data = null, message = 'Success', statusCode = 200) => {
  return {
    statusCode,
    success: statusCode < 400,
    message,
    data,
    timestamp: new Date().toISOString(),
  };
};

/**
 * API error response formatter
 */
export const formatApiError = (error) => {
  const statusCode = error.statusCode || 500;
  const message = error.message || 'An unexpected error occurred';
  const code = error.code || 'INTERNAL_ERROR';

  return {
    statusCode,
    success: false,
    message,
    code,
    details: error.details || {},
    timestamp: new Date().toISOString(),
  };
};

/**
 * Wrap async handlers for error handling
 */
export const asyncHandler = (fn) => {
  return (req, res) => {
    Promise.resolve(fn(req, res)).catch((error) => {
      logError(error, { method: req.method, url: req.url });

      if (error instanceof RoadWatchError) {
        return res.status(error.statusCode).json(formatApiError(error));
      }

      // Default error response
      res.status(500).json(formatApiError(new RoadWatchError('An unexpected error occurred')));
    });
  };
};

export default RoadWatchError;
