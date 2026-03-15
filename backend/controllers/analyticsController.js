// controllers/analyticsController.js
const { AnalyticsEvent } = require('../models/new_models');
const WorkerProfile      = require('../models/WorkerProfile');
const { Booking }        = require('../models');
const { cache, TTL }     = require('../config/redis');

// POST /api/analytics/track  (frontend event tracking)
exports.track = async (req, res) => {
  try {
    const { entity_type, entity_id, event, source, device } = req.body;
    const dateKey = new Date().toISOString().slice(0,10);

    // Async insert — don't block the response
    AnalyticsEvent.create({
      entity_type, entity_id, event, source, device: device || 'desktop',
      viewer:   req.user?._id || null,
      worker:   req.body.worker_id || null,
      country:  req.headers['cf-ipcountry'] || '',
      city:     req.body.city || '',
      date_key: dateKey,
    }).catch(() => {});

    res.status(202).json({ success:true });
  } catch { res.status(202).json({ success:true }); }
};

// GET /api/analytics/overview
exports.overview = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Profile not found' });

    const now   = new Date();
    const d7    = new Date(now - 7*86400000);
    const d30   = new Date(now - 30*86400000);
    const prev7 = new Date(now - 14*86400000);

    const [views7, views7prev, bookings7, revenue30, messages7] = await Promise.all([
      AnalyticsEvent.countDocuments({ worker: worker._id, event:'view',    createdAt:{ $gte:d7 } }),
      AnalyticsEvent.countDocuments({ worker: worker._id, event:'view',    createdAt:{ $gte:prev7, $lt:d7 } }),
      Booking.countDocuments({ worker: worker._id, createdAt:{ $gte:d7 } }),
      Booking.aggregate([
        { $match: { worker: worker._id, status:'confirmed', createdAt:{ $gte:d30 } } },
        { $group: { _id:null, total:{ $sum:'$worker_earnings' } } },
      ]),
      AnalyticsEvent.countDocuments({ worker: worker._id, event:'message', createdAt:{ $gte:d7 } }),
    ]);

    const viewDelta   = views7prev > 0 ? Math.round(((views7-views7prev)/views7prev)*100) : 0;
    const convRate    = views7 > 0 ? Math.round((bookings7/views7)*100) : 0;

    res.json({ success:true, data: {
      views_7d:    views7,
      view_delta:  viewDelta,
      bookings_7d: bookings7,
      revenue_30d: parseFloat((revenue30[0]?.total || 0).toFixed(2)),
      messages_7d: messages7,
      conversion_rate: convRate,
    }});
  } catch (err) { next(err); }
};

// GET /api/analytics/revenue-chart
exports.revenueChart = async (req, res, next) => {
  try {
    const worker  = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Profile not found' });

    const { period = 'monthly', limit = 12 } = req.query;
    const groupFormat = period === 'daily'
      ? { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }
      : period === 'weekly'
        ? { $isoWeek: '$createdAt' }
        : { $dateToString: { format: '%Y-%m', date: '$createdAt' } };

    const data = await Booking.aggregate([
      { $match: { worker: worker._id, status:'confirmed' } },
      { $group: {
        _id:        groupFormat,
        revenue:    { $sum:'$worker_earnings' },
        jobs:       { $sum:1 },
        avg_price:  { $avg:'$quoted_price' },
      }},
      { $sort:  { _id:1 } },
      { $limit: parseInt(limit) },
    ]);

    res.json({ success:true, data });
  } catch (err) { next(err); }
};

// GET /api/analytics/traffic
exports.trafficSources = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Profile not found' });

    const d30  = new Date(Date.now() - 30*86400000);
    const data = await AnalyticsEvent.aggregate([
      { $match: { worker: worker._id, event:'view', createdAt:{ $gte:d30 } } },
      { $group: { _id:'$source', count:{ $sum:1 } } },
      { $sort:  { count:-1 } },
    ]);

    res.json({ success:true, data });
  } catch (err) { next(err); }
};

// GET /api/analytics/gig-performance
exports.gigPerformance = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Profile not found' });

    const d30  = new Date(Date.now() - 30*86400000);
    const data = await AnalyticsEvent.aggregate([
      { $match: { worker: worker._id, entity_type:'gig', createdAt:{ $gte:d30 } } },
      { $group: {
        _id:         '$entity_id',
        views:       { $sum: { $cond:[{ $eq:['$event','view'] }, 1, 0] } },
        bookings:    { $sum: { $cond:[{ $eq:['$event','booking'] }, 1, 0] } },
        messages:    { $sum: { $cond:[{ $eq:['$event','message'] }, 1, 0] } },
      }},
      { $lookup: { from:'gigs', localField:'_id', foreignField:'_id', as:'gig' } },
      { $unwind: '$gig' },
      { $project: { gig_title:'$gig.title', views:1, bookings:1, messages:1,
        conversion: { $cond:[{ $gt:['$views',0] }, { $divide:['$bookings','$views'] }, 0] } } },
      { $sort: { bookings:-1 } },
    ]);

    res.json({ success:true, data });
  } catch (err) { next(err); }
};
