/**
 * Rate limiting middleware
 */

const rateLimitStore = new Map();

/**
 * Rate limit configuration
 */
const defaultConfig = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 100, // max requests per window
  keyGenerator: (req) => req.ip || req.socket?.remoteAddress || 'unknown',
};

/**
 * Check if request should be rate limited
 */
export const checkRateLimit = (req, config = {}) => {
  const settings = { ...defaultConfig, ...config };
  const key = settings.keyGenerator(req);
  const now = Date.now();

  // Get or create rate limit entry
  let entry = rateLimitStore.get(key);

  if (!entry || now - entry.windowStart > settings.windowMs) {
    entry = {
      windowStart: now,
      count: 0,
    };
    rateLimitStore.set(key, entry);
  }

  entry.count++;

  const isLimited = entry.count > settings.maxRequests;
  const remaining = Math.max(0, settings.maxRequests - entry.count);
  const retryAfter = Math.ceil((entry.windowStart + settings.windowMs - now) / 1000);

  return {
    isLimited,
    count: entry.count,
    limit: settings.maxRequests,
    remaining,
    resetTime: new Date(entry.windowStart + settings.windowMs),
    retryAfter,
  };
};

/**
 * Middleware for rate limiting
 */
export const rateLimitMiddleware = (config = {}) => {
  return (req, res, next) => {
    const rateLimitInfo = checkRateLimit(req, config);

    // Add rate limit headers
    res.setHeader('X-RateLimit-Limit', rateLimitInfo.limit);
    res.setHeader('X-RateLimit-Remaining', rateLimitInfo.remaining);
    res.setHeader('X-RateLimit-Reset', rateLimitInfo.resetTime.toISOString());

    if (rateLimitInfo.isLimited) {
      res.setHeader('Retry-After', rateLimitInfo.retryAfter);
      return res.status(429).json({
        success: false,
        message: 'Too many requests',
        retryAfter: rateLimitInfo.retryAfter,
      });
    }

    next();
  };
};

/**
 * Clear rate limit for specific key
 */
export const clearRateLimit = (key) => {
  rateLimitStore.delete(key);
};

/**
 * Clear all rate limits
 */
export const clearAllRateLimits = () => {
  rateLimitStore.clear();
};

/**
 * Get rate limit statistics
 */
export const getRateLimitStats = () => {
  return {
    trackedIPs: rateLimitStore.size,
    entries: Array.from(rateLimitStore.entries()).map(([key, value]) => ({
      key,
      count: value.count,
      windowStart: new Date(value.windowStart),
    })),
  };
};

/**
 * Cleanup old entries periodically
 */
setInterval(() => {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;

  for (const [key, entry] of rateLimitStore.entries()) {
    if (now - entry.windowStart > windowMs * 2) {
      rateLimitStore.delete(key);
    }
  }
}, 60000); // Cleanup every minute

export default checkRateLimit;
