/**
 * Simple in-memory cache for frequently accessed data
 */

class Cache {
  constructor() {
    this.store = new Map();
    this.timers = new Map();
    this.stats = {
      hits: 0,
      misses: 0,
      sets: 0,
    };
    this.maxSize = 1000; // Max cache entries
  }

  /**
   * Set value in cache with optional TTL (in seconds)
   */
  set(key, value, ttl = 300) {
    // Clear existing timer if any
    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
    }

    // Implement LRU - remove oldest if cache full
    if (this.store.size >= this.maxSize && !this.store.has(key)) {
      const firstKey = this.store.keys().next().value;
      this.delete(firstKey);
    }

    this.store.set(key, {
      value,
      createdAt: Date.now(),
      ttl: ttl * 1000,
      hits: 0,
    });

    // Set expiration timer
    if (ttl > 0) {
      const timer = setTimeout(() => {
        this.delete(key);
      }, ttl * 1000);

      this.timers.set(key, timer);
    }

    this.stats.sets++;
  }

  /**
   * Get value from cache with stale-while-revalidate support
   */
  get(key, staleTime = 0) {
    const item = this.store.get(key);

    if (!item) {
      this.stats.misses++;
      return null;
    }

    const now = Date.now();
    const age = now - item.createdAt;

    // Check if expired
    if (age > item.ttl) {
      this.delete(key);
      this.stats.misses++;
      return null;
    }

    // Return stale data if within stale window but expired
    if (staleTime > 0 && age > item.ttl && age < item.ttl + staleTime * 1000) {
      item.hits++;
      this.stats.hits++;
      return item.value;
    }

    item.hits++;
    this.stats.hits++;
    return item.value;
  }

  /**
   * Delete specific key
   */
  delete(key) {
    this.store.delete(key);
    if (this.timers.has(key)) {
      clearTimeout(this.timers.get(key));
      this.timers.delete(key);
    }
  }

  /**
   * Clear all cache
   */
  clear() {
    this.store.forEach((_, key) => {
      this.delete(key);
    });
    this.stats = { hits: 0, misses: 0, sets: 0 };
  }

  /**
   * Get cache statistics
   */
  getStats() {
    const hitRate =
      this.stats.hits + this.stats.misses > 0
        ? ((this.stats.hits / (this.stats.hits + this.stats.misses)) * 100).toFixed(2)
        : 0;

    return {
      size: this.store.size,
      maxSize: this.maxSize,
      keys: Array.from(this.store.keys()),
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: `${hitRate}%`,
      sets: this.stats.sets,
    };
  }

  /**
   * Get or set value (cache-aside pattern)
   */
  async getOrSet(key, fetchFn, ttl = 300) {
    const cached = this.get(key);
    if (cached !== null) return cached;

    const value = await fetchFn();
    this.set(key, value, ttl);
    return value;
  }

  /**
   * Invalidate patterns (e.g., "reports:*")
   */
  invalidatePattern(pattern) {
    const regex = new RegExp(pattern.replace(/\*/g, '.*'));
    Array.from(this.store.keys()).forEach((key) => {
      if (regex.test(key)) {
        this.delete(key);
      }
    });
  }

  /**
   * Preload cache with data
   */
  preload(data) {
    Object.entries(data).forEach(([key, { value, ttl }]) => {
      this.set(key, value, ttl || 300);
    });
  }
}

// Global cache instance
export const cache = new Cache();

/**
 * Cache key generators for common patterns
 */
export const cacheKeys = {
  reports: (limit, offset, filter = {}) => {
    const filterStr = Object.keys(filter).length > 0 ? JSON.stringify(filter) : 'all';
    return `reports:${limit}:${offset}:${filterStr}`;
  },
  report: (id) => `report:${id}`,
  user: (id) => `user:${id}`,
  userEmail: (email) => `user:email:${email}`,
  statistics: (filter = {}) => `stats:${JSON.stringify(filter)}`,
  reportsNearby: (lat, lng, radius) => `reports:nearby:${lat}:${lng}:${radius}`,
  reportsList: () => 'reports:list:*',
};
