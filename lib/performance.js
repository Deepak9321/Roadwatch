/**
 * Performance monitoring utilities for production
 */

class PerformanceMonitor {
  constructor() {
    this.metrics = {
      apiCalls: [],
      dbQueries: [],
      errors: [],
    };
    this.maxMetrics = 100;
  }

  /**
   * Record API call
   */
  recordApiCall(endpoint, duration, statusCode) {
    this.metrics.apiCalls.push({
      endpoint,
      duration,
      statusCode,
      timestamp: new Date(),
    });

    // Keep only recent metrics
    if (this.metrics.apiCalls.length > this.maxMetrics) {
      this.metrics.apiCalls.shift();
    }
  }

  /**
   * Record database query
   */
  recordDbQuery(query, duration) {
    this.metrics.dbQueries.push({
      query,
      duration,
      timestamp: new Date(),
    });

    if (this.metrics.dbQueries.length > this.maxMetrics) {
      this.metrics.dbQueries.shift();
    }
  }

  /**
   * Record error
   */
  recordError(error, context) {
    this.metrics.errors.push({
      message: error.message,
      stack: error.stack,
      context,
      timestamp: new Date(),
    });

    if (this.metrics.errors.length > this.maxMetrics) {
      this.metrics.errors.shift();
    }
  }

  /**
   * Get average API response time
   */
  getAvgApiTime(endpoint) {
    const calls = this.metrics.apiCalls.filter((c) => c.endpoint === endpoint);
    if (calls.length === 0) return 0;

    const total = calls.reduce((sum, c) => sum + c.duration, 0);
    return Math.round(total / calls.length);
  }

  /**
   * Get slowest API endpoints
   */
  getSlowestEndpoints(limit = 5) {
    return this.metrics.apiCalls.sort((a, b) => b.duration - a.duration).slice(0, limit);
  }

  /**
   * Get error rate
   */
  getErrorRate() {
    const errorCount = this.metrics.apiCalls.filter((c) => c.statusCode >= 400).length;
    const totalCount = this.metrics.apiCalls.length;

    if (totalCount === 0) return 0;
    return ((errorCount / totalCount) * 100).toFixed(2);
  }

  /**
   * Get performance summary
   */
  getSummary() {
    return {
      totalApiCalls: this.metrics.apiCalls.length,
      totalDbQueries: this.metrics.dbQueries.length,
      totalErrors: this.metrics.errors.length,
      avgApiTime: Math.round(
        this.metrics.apiCalls.reduce((sum, c) => sum + c.duration, 0) /
          (this.metrics.apiCalls.length || 1)
      ),
      errorRate: `${this.getErrorRate()}%`,
      slowestEndpoints: this.getSlowestEndpoints(3),
    };
  }

  /**
   * Reset metrics
   */
  reset() {
    this.metrics = {
      apiCalls: [],
      dbQueries: [],
      errors: [],
    };
  }
}

// Global performance monitor
export const performanceMonitor = new PerformanceMonitor();

/**
 * Middleware for measuring API response time
 */
export function withPerformanceMetrics(handler) {
  return async (req, res) => {
    const startTime = Date.now();

    try {
      const response = await handler(req, res);
      const duration = Date.now() - startTime;

      // Record metrics
      performanceMonitor.recordApiCall(req.url, duration, response.status || 200);

      // Log slow requests
      if (duration > 1000 && process.env.NODE_ENV === 'development') {
        console.warn(`Slow API: ${req.url} took ${duration}ms`);
      }

      return response;
    } catch (error) {
      const duration = Date.now() - startTime;
      performanceMonitor.recordError(error, { url: req.url, duration });
      throw error;
    }
  };
}

export default performanceMonitor;
