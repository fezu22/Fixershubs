// middleware/rateLimiter.js
const rateLimit  = require('express-rate-limit');

const makeLimit = (windowMs, max, message, keyPrefix = 'rl') => {
  const opts = {
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders:   false,
    handler: (req, res) => res.status(429).json({
      success: false,
      message: message || 'Too many requests. Please try again later.',
      retry_after: Math.ceil(windowMs / 1000),
    }),
    keyGenerator: (req) => {
      const userId = req.user?._id?.toString();
      const ip     = req.ip || req.headers['x-forwarded-for']?.split(',')[0] || 'unknown';
      return `${keyPrefix}:${userId || ip}`;
    },
  };

  return rateLimit(opts);
};

const limiters = {
  // Public API
  publicSearch:  makeLimit(15 * 60 * 1000, 150, 'Search rate limit exceeded', 'search'),
  publicGeneral: makeLimit(15 * 60 * 1000, 200, 'Rate limit exceeded',        'pub'),

  // Authenticated
  authedGeneral: makeLimit(15 * 60 * 1000, 400, 'Rate limit exceeded',        'auth'),
  messaging:     makeLimit(60 * 1000,       60,  'Message rate limit exceeded','msg'),

  // Sensitive
  aiEndpoints:   makeLimit(60 * 1000,       20,  'AI rate limit exceeded',     'ai'),
  imageUpload:   makeLimit(60 * 60 * 1000,  20,  'Upload rate limit exceeded', 'upload'),

  // Auth endpoints
  login:         makeLimit(15 * 60 * 1000, 20,  'Too many login attempts',    'login'),
  register:      makeLimit(60 * 60 * 1000, 10,  'Too many registrations',     'register'),

  // Payments
  payment:       makeLimit(60 * 60 * 1000, 30,  'Payment rate limit exceeded','payment'),
};

module.exports = limiters;
