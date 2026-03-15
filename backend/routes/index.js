// routes/index.js — All FixerHub v2 routes
const router = require('express').Router();
const { body } = require('express-validator');

// ── Controllers ───────────────────────────────────────────────────
const authCtrl        = require('../controllers/authController');
const workerCtrl      = require('../controllers/workerController');
const bookingCtrl     = require('../controllers/bookingController');
const gigCtrl         = require('../controllers/gigController');
const instantJobCtrl  = require('../controllers/instantJobController');
const subscriptionCtrl= require('../controllers/subscriptionController');
const analyticsCtrl   = require('../controllers/analyticsController');
const mapCtrl         = require('../controllers/mapController');
const otherCtrl       = require('../controllers/index');
const extraCtrl       = require('../controllers/extraControllers');

// ── Middleware ────────────────────────────────────────────────────
const { protect, requireRole, optionalAuth } = require('../middleware/auth');
const { validate }        = require('../middleware/errorHandler');
const { loadSubscription, requireFeature } = require('../middleware/subscription');
const { withCache, invalidateWorker, TTL, buildKey } = require('../middleware/cache');
const limiters            = require('../middleware/rateLimiter');
const { upload }          = require('../config/cloudinary');
const User                = require('../models/User');
const aiService           = require('../services/aiService');

// ── AUTH ──────────────────────────────────────────────────────────
router.post('/auth/register',
  limiters.register,
  [body('full_name').trim().notEmpty(), body('email').isEmail().normalizeEmail(), body('password').isLength({min:8})],
  validate, authCtrl.register);
router.post('/auth/login',        limiters.login, [body('email').isEmail().normalizeEmail(), body('password').notEmpty()], validate, authCtrl.login);
router.post('/auth/firebase',     limiters.login, authCtrl.loginWithFirebase);
router.post('/auth/refresh',      authCtrl.refresh);
router.post('/auth/logout',       authCtrl.logout);
router.get ('/auth/me',           protect, authCtrl.getMe);
router.patch('/auth/change-password', protect, authCtrl.changePassword);

// FCM token
router.post('/auth/fcm-token',  protect, async (req,res,next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, { fcm_token: req.body.token });
    res.json({ success:true });
  } catch(e){next(e);}
});

// ── USERS ─────────────────────────────────────────────────────────
router.get  ('/users/me',       protect, (req,res) => res.json({success:true,data:req.user}));
router.patch('/users/me',       protect, upload.avatar.single('avatar'), async (req,res,next) => {
  try {
    const allowed = ['full_name','phone','country','city','timezone','preferred_language'];
    const update  = {};
    for (const k of allowed) if (req.body[k] !== undefined) update[k] = req.body[k];
    if (req.file) update.avatar_url = req.file.path;
    const user = await User.findByIdAndUpdate(req.user._id, update, {new:true}).select('-password_hash');
    res.json({success:true, data:user});
  } catch(e){next(e);}
});

// ── CATEGORIES ────────────────────────────────────────────────────
router.get('/categories',                withCache(TTL.CATEGORIES), otherCtrl.listCategories);
router.get('/categories/:slug/workers',  limiters.publicSearch, otherCtrl.workersByCategory);

// ── WORKERS ───────────────────────────────────────────────────────
router.get ('/workers',                  limiters.publicSearch, optionalAuth, withCache(TTL.WORKER_SEARCH, req => buildKey('workers:search', JSON.stringify(req.query))), workerCtrl.search);
router.get ('/workers/dashboard/stats',  protect, requireRole('worker'), workerCtrl.getDashboard);
router.get ('/workers/:id',              optionalAuth, withCache(TTL.WORKER_PROFILE, req => buildKey('worker', req.params.id)), workerCtrl.getProfile);
router.post('/workers/profile',          protect, workerCtrl.createProfile);
router.patch('/workers/profile',         protect, requireRole('worker'), async (req,res,next) => {
  await workerCtrl.updateProfile(req,res,next);
  await invalidateWorker(req.user._id.toString()).catch(()=>{});
});
router.patch('/workers/availability',    protect, requireRole('worker'), workerCtrl.setAvailability);
router.post('/workers/skills',           protect, requireRole('worker'), workerCtrl.addSkills);

// ── GIGS ──────────────────────────────────────────────────────────
router.get ('/gigs',            limiters.publicSearch, optionalAuth, gigCtrl.list);
router.get ('/gigs/my',         protect, requireRole('worker'), gigCtrl.listMine);
router.get ('/gigs/:id',        optionalAuth, gigCtrl.getById);
router.post('/gigs',            protect, requireRole('worker'), loadSubscription, gigCtrl.create);
router.patch('/gigs/:id',       protect, requireRole('worker'), gigCtrl.update);
router.delete('/gigs/:id',      protect, requireRole('worker'), gigCtrl.remove);
router.patch('/gigs/:id/pause', protect, requireRole('worker'), gigCtrl.togglePause);
router.post('/gigs/ai-generate',protect, requireRole('worker'), limiters.aiEndpoints, gigCtrl.aiGenerate);
router.get ('/gigs/:id/analytics', protect, requireRole('worker'), analyticsCtrl.gigPerformance);

// ── INSTANT JOBS ──────────────────────────────────────────────────
router.post  ('/instant-jobs',                  protect, instantJobCtrl.create);
router.get   ('/instant-jobs/nearby',           protect, requireRole('worker'), loadSubscription, requireFeature('instant_job_access'), instantJobCtrl.getNearby);
router.get   ('/instant-jobs/my',               protect, instantJobCtrl.getMine);
router.post  ('/instant-jobs/:id/respond',      protect, requireRole('worker'), instantJobCtrl.respond);
router.patch ('/instant-jobs/:id/assign',       protect, instantJobCtrl.assign);
router.get   ('/instant-jobs/live',             protect, instantJobCtrl.liveStream);

// ── BOOKINGS ──────────────────────────────────────────────────────
router.post  ('/bookings',                      protect, bookingCtrl.create);
router.get   ('/bookings/my',                   protect, bookingCtrl.listMine);
router.get   ('/bookings/earnings/chart',       protect, requireRole('worker'), bookingCtrl.earningsChart);
router.get   ('/bookings/:id',                  protect, bookingCtrl.getById);
router.patch ('/bookings/:id/status',           protect, bookingCtrl.updateStatus);
router.get   ('/bookings/:id/messages',         protect, bookingCtrl.getMessages);
router.post  ('/bookings/:id/messages',         protect, limiters.messaging, bookingCtrl.sendMessage);
router.post  ('/bookings/:booking_id/reviews',  protect, bookingCtrl.createReview);

// ── PORTFOLIO ─────────────────────────────────────────────────────
router.post  ('/portfolio',                     protect, requireRole('worker'), upload.portfolio.array('images', 4), extraCtrl.create);
router.get   ('/portfolio/worker/:worker_id',   optionalAuth, extraCtrl.getWorkerPortfolio);
router.get   ('/portfolio/my',                  protect, requireRole('worker'), extraCtrl.getMine);
router.patch ('/portfolio/:id',                 protect, requireRole('worker'), extraCtrl.update);
router.delete('/portfolio/:id',                 protect, requireRole('worker'), extraCtrl.remove);
router.post  ('/portfolio/:id/like',            protect, extraCtrl.like);

// ── AVAILABILITY ──────────────────────────────────────────────────
router.get   ('/availability/:worker_id',       optionalAuth, extraCtrl.get);
router.put   ('/availability',                  protect, requireRole('worker'), extraCtrl.set);
router.post  ('/availability/block',            protect, requireRole('worker'), extraCtrl.blockDate);
router.delete('/availability/block/:id',        protect, requireRole('worker'), extraCtrl.unblockDate);
router.get   ('/availability/slots',            optionalAuth, extraCtrl.getSlots);

// ── FAVORITES ─────────────────────────────────────────────────────
router.post  ('/favorites/:worker_id',          protect, extraCtrl.save);
router.delete('/favorites/:worker_id',          protect, extraCtrl.unsave);
router.get   ('/favorites',                     protect, extraCtrl.listMine);
router.get   ('/favorites/check/:worker_id',    protect, extraCtrl.check);

// ── REFERRALS ─────────────────────────────────────────────────────
router.get ('/referrals/my-code',               protect, extraCtrl.getMyCode);
router.post('/referrals/apply',                 protect, extraCtrl.applyCode);
router.get ('/referrals/stats',                 protect, extraCtrl.getStats);

// ── PAYMENTS ──────────────────────────────────────────────────────
router.post('/payments/create-intent',          protect, limiters.payment, otherCtrl.createIntent);
router.post('/payments/webhook',                otherCtrl.stripeWebhook);

// ── SUBSCRIPTIONS ─────────────────────────────────────────────────
router.get ('/subscriptions/plans',             subscriptionCtrl.getPlans);
router.get ('/subscriptions/mine',              protect, loadSubscription, subscriptionCtrl.getMine);
router.post('/subscriptions/upgrade',           protect, requireRole('worker'), limiters.payment, subscriptionCtrl.upgrade);
router.post('/subscriptions/cancel',            protect, requireRole('worker'), subscriptionCtrl.cancel);
router.post('/subscriptions/webhook',           subscriptionCtrl.webhook);
router.get ('/subscriptions/invoices',          protect, requireRole('worker'), subscriptionCtrl.getInvoices);

// ── NOTIFICATIONS ─────────────────────────────────────────────────
router.get   ('/notifications',                 protect, otherCtrl.listNotifications);
router.patch ('/notifications/read-all',        protect, otherCtrl.markAllRead);

// ── WITHDRAWALS ───────────────────────────────────────────────────
router.post('/withdrawals',                     protect, requireRole('worker'), otherCtrl.requestWithdrawal);
router.get ('/withdrawals',                     protect, requireRole('worker'), otherCtrl.listWithdrawals);
router.get ('/withdrawals/balance',             protect, requireRole('worker'), otherCtrl.getBalance);

// ── MAP ───────────────────────────────────────────────────────────
router.get ('/map/workers',                     limiters.publicSearch, mapCtrl.getWorkers);
router.post('/map/worker/location',             protect, requireRole('worker'), mapCtrl.updateLocation);
router.get ('/map/worker/:id/location',         protect, mapCtrl.getWorkerLocation);
router.get ('/map/instant-jobs',                protect, mapCtrl.getInstantJobs);

// ── ANALYTICS ─────────────────────────────────────────────────────
router.post('/analytics/track',                 limiters.authedGeneral, analyticsCtrl.track);
router.get ('/analytics/overview',              protect, requireRole('worker'), loadSubscription, analyticsCtrl.overview);
router.get ('/analytics/revenue-chart',         protect, requireRole('worker'), analyticsCtrl.revenueChart);
router.get ('/analytics/traffic',               protect, requireRole('worker'), analyticsCtrl.trafficSources);
router.get ('/analytics/gig-performance',       protect, requireRole('worker'), analyticsCtrl.gigPerformance);

// ── AI ────────────────────────────────────────────────────────────
router.get ('/ai/price-estimate',               optionalAuth, limiters.aiEndpoints, otherCtrl.priceEstimate);
router.get ('/ai/recommendations',              optionalAuth, limiters.aiEndpoints, otherCtrl.recommendations);
router.get ('/ai/search-suggestions',           limiters.publicSearch, async (req,res,next) => {
  try {
    const suggestions = await aiService.getSearchSuggestions(req.query.q || '', 6);
    res.json({ success:true, data: suggestions });
  } catch(e){next(e);}
});
router.post('/ai/match-workers',                optionalAuth, limiters.aiEndpoints, async (req,res,next) => {
  try {
    const WorkerProfile = require('../models/WorkerProfile');
    const workers = await WorkerProfile.find({ availability_status:{ $ne:'offline' } }).limit(30).lean();
    const matches = await aiService.matchWorkersToJob({ ...req.body, workers });
    res.json({ success:true, data: matches });
  } catch(e){next(e);}
});
router.post('/ai/improvement-tips',             protect, requireRole('worker'), limiters.aiEndpoints, async (req,res,next) => {
  try {
    const WorkerProfile = require('../models/WorkerProfile');
    const profile = await WorkerProfile.findOne({ user: req.user._id }).lean();
    if (!profile) return res.status(404).json({ success:false, message:'Profile not found' });
    const tips = await aiService.getWorkerImprovementTips({ profile, recent_stats: req.body });
    res.json({ success:true, data: tips });
  } catch(e){next(e);}
});

// ── DISPUTES ──────────────────────────────────────────────────────
router.post('/disputes/:booking_id',            protect, async (req,res,next) => {
  try {
    const { Dispute, Booking } = require('../models');
    const b = await Booking.findById(req.params.booking_id);
    if (!b) return res.status(404).json({success:false,message:'Not found'});
    b.status = 'disputed'; await b.save();
    const d = await Dispute.create({ booking:b._id, raised_by:req.user._id, ...req.body });
    res.status(201).json({success:true,data:d});
  } catch(e){next(e);}
});

// ── ADMIN ─────────────────────────────────────────────────────────
router.get   ('/admin',                         protect, requireRole('admin'), otherCtrl.adminDashboard);
router.get   ('/admin/users',                   protect, requireRole('admin'), otherCtrl.listUsers);
router.patch ('/admin/users/:id/ban',           protect, requireRole('admin'), otherCtrl.banUser);
router.patch ('/admin/workers/:id/verify',      protect, requireRole('admin'), otherCtrl.verifyWorker);
router.get   ('/admin/subscriptions',           protect, requireRole('admin'), async (req,res,next) => {
  try {
    const { Subscription } = require('../models/new_models');
    const stats = await Subscription.aggregate([
      { $group: { _id:'$plan', count:{ $sum:1 } } },
    ]);
    res.json({ success:true, data: stats });
  } catch(e){next(e);}
});

// ── HEALTH ────────────────────────────────────────────────────────
router.get('/health', (req, res) => {
  const mongoose = require('mongoose');
  res.json({
    status:   'ok',
    version:  '2.0.0',
    db:       mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    redis:    'removed',
    uptime:   process.uptime().toFixed(0) + 's',
  });
});

module.exports = router;
