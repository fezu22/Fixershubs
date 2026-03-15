// config/redis.js
// Redis has been removed from the project. This file is a lightweight
// compatibility shim so existing imports keep working without errors.

// Minimal TTL object kept for compatibility; values are not used for caching.
const TTL = {
  WORKER_SEARCH: 300,
  WORKER_PROFILE: 600,
  CATEGORIES: 3600,
  FEATURED_HOME: 900,
  AI_PRICE: 1800,
  GIG_DETAIL: 600,
  MAP_WORKERS: 30,
  NOTIF_COUNT: 120,
  SUBSCRIPTION: 300,
};

// No-op cache implementation: all operations are in-memory / ignored.
const cache = {
  async get(_key) {
    return null;
  },

  async set(_key, _value, _ttl = 300) {
    // no-op
  },

  async del(..._keys) {
    // no-op
  },

  async delPattern(_pattern) {
    // no-op
  },

  async incr(_key, _ttl = 60) {
    return 1;
  },

  buildKey: (...parts) => `fh:${parts.join(':')}`,
};

// No real Redis client; these are stubs.
const connectRedis = () => null;
const getClient = () => null;

module.exports = { connectRedis, getClient, cache, TTL };

// (Real Redis implementation has been removed.)