// middleware/cache.js
// Redis has been removed; these helpers are now no-ops to keep the API stable.

// TTL placeholders (kept for compatibility with existing imports)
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

// No-op cache wrapper: just calls through to the handler.
const withCache = (_ttl = TTL.WORKER_PROFILE, _keyFn = null) =>
  async (req, res, next) => next();

// No-op invalidation helpers.
const invalidateWorker = async (_workerId) => {};
const invalidateGig = async (_gigId) => {};
const invalidateCategories = async () => {};

// Simple key builder kept for compatibility where used.
const buildKey = (...parts) => `fh:${parts.join(':')}`;

module.exports = { withCache, invalidateWorker, invalidateGig, invalidateCategories, TTL, buildKey };
