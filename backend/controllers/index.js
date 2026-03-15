// controllers/index.js
const mongoose      = require('mongoose');
const WorkerProfile = require('../models/WorkerProfile');

exports.listCategories = async (req, res, next) => {
  try {
    const Category = mongoose.model('Category');
    const cats     = await Category.find({ is_active: true }).sort({ display_order: 1 }).lean();
    const withCounts = await Promise.all(cats.map(async c => ({
      ...c,
      worker_count: await WorkerProfile.countDocuments({ 'skills.category': c._id }),
    })));
    res.json({ success: true, data: withCounts });
  } catch (err) { next(err); }
};

exports.workersByCategory = async (req, res, next) => {
  try {
    const Category = mongoose.model('Category');
    const cat      = await Category.findOne({ slug: req.params.slug });
    if (!cat) return res.status(404).json({ success: false, message: 'Category not found' });
    const { page = 1, limit = 20, sort = 'reputation' } = req.query;
    const sortMap = { reputation:{ reputation_score:-1 }, rating:{ avg_rating:-1 }, price_asc:{ hourly_rate:1 } };
    const workers = await WorkerProfile.find({ 'skills.category': cat._id })
      .populate('user', 'full_name avatar_url city country')
      .populate('skills.category', 'name emoji slug')
      .sort(sortMap[sort] || sortMap.reputation)
      .skip((parseInt(page)-1)*parseInt(limit)).limit(parseInt(limit)).lean();
    res.json({ success: true, data: { category: cat, workers } });
  } catch (err) { next(err); }
};

exports.createIntent = async (req, res, next) => {
  try {
    const { Booking, Payment } = require('../models/index');
    const booking = await Booking.findById(req.body.booking_id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    const feeAmt    = parseFloat(((booking.quoted_price * 8) / 100).toFixed(2));
    const workerNet = parseFloat((booking.quoted_price - feeAmt).toFixed(2));
    const existing  = await Payment.findOne({ booking: booking._id });
    if (!existing) {
      await Payment.create({
        booking: booking._id, payer: req.user._id, payee: booking.worker,
        amount: booking.quoted_price, platform_fee: feeAmt, worker_net: workerNet,
        method: req.body.method || 'stripe', status: 'in_escrow',
        escrow_status: 'holding', escrow_held_at: new Date(),
      });
    }
    res.json({ success: true, data: { client_secret: 'pi_test_placeholder', amount: booking.quoted_price } });
  } catch (err) { next(err); }
};

exports.stripeWebhook = (req, res) => res.sendStatus(200);

exports.listNotifications = async (req, res, next) => {
  try {
    const { Notification } = require('../models/index');
    const { page = 1, limit = 20, unread_only } = req.query;
    const filter = { user: req.user._id };
    if (unread_only === 'true') filter.is_read = false;
    const [notifications, unread] = await Promise.all([
      Notification.find(filter).sort({ createdAt:-1 }).skip((parseInt(page)-1)*parseInt(limit)).limit(parseInt(limit)).lean(),
      Notification.countDocuments({ user: req.user._id, is_read: false }),
    ]);
    res.json({ success: true, data: notifications, unread });
  } catch (err) { next(err); }
};

exports.markAllRead = async (req, res, next) => {
  try {
    const { Notification } = require('../models/index');
    await Notification.updateMany({ user: req.user._id, is_read: false }, { is_read: true, read_at: new Date() });
    res.json({ success: true, message: 'All read' });
  } catch (err) { next(err); }
};

exports.requestWithdrawal = async (req, res, next) => {
  try {
    const { Withdrawal } = require('../models/index');
    const { amount, method, currency = 'USD', account_details = {} } = req.body;
    const profile = await WorkerProfile.findOne({ user: req.user._id });
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });
    if (profile.pending_payout < parseFloat(amount))
      return res.status(400).json({ success: false, message: 'Insufficient balance' });
    profile.pending_payout -= parseFloat(amount);
    await profile.save();
    const w = await Withdrawal.create({ worker: profile._id, amount, currency, method, account_details });
    res.status(201).json({ success: true, data: w });
  } catch (err) { next(err); }
};

exports.listWithdrawals = async (req, res, next) => {
  try {
    const { Withdrawal } = require('../models/index');
    const profile = await WorkerProfile.findOne({ user: req.user._id });
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });
    const list = await Withdrawal.find({ worker: profile._id }).sort({ createdAt:-1 }).lean();
    res.json({ success: true, data: list });
  } catch (err) { next(err); }
};

exports.getBalance = async (req, res, next) => {
  try {
    const profile = await WorkerProfile.findOne({ user: req.user._id }, 'total_earnings pending_payout');
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });
    res.json({ success: true, data: {
      total_earnings: profile.total_earnings,
      pending_payout: profile.pending_payout,
      withdrawn: parseFloat((profile.total_earnings - profile.pending_payout).toFixed(2)),
    }});
  } catch (err) { next(err); }
};

exports.priceEstimate = async (req, res, next) => {
  try {
    const { Booking } = require('../models/index');
    const { category_id, estimated_hours = 1 } = req.query;
    if (!category_id) return res.status(400).json({ success: false, message: 'category_id required' });
    const stats = await Booking.aggregate([
      { $match: { category: new mongoose.Types.ObjectId(category_id), status: 'confirmed' } },
      { $project: { rate: { $divide: ['$quoted_price', { $ifNull: ['$estimated_hours', 1] }] } } },
      { $group: { _id: null, avg: { $avg: '$rate' }, min: { $min: '$rate' }, max: { $max: '$rate' }, count: { $sum: 1 } } },
    ]);
    const hours = parseFloat(estimated_hours);
    if (!stats.length || stats[0].count < 3) {
      const r = (await WorkerProfile.aggregate([
        { $match: { 'skills.category': new mongoose.Types.ObjectId(category_id) } },
        { $group: { _id: null, avg: { $avg: '$hourly_rate' }, min: { $min: '$hourly_rate' }, max: { $max: '$hourly_rate' } } },
      ]))[0] || { avg:35, min:20, max:80 };
      return res.json({ success: true, data: { min: Math.round(r.min*hours), suggested: Math.round(r.avg*hours), max: Math.round(r.max*hours), currency:'USD', confidence:'low', note:'Based on platform averages' }});
    }
    const s = stats[0];
    res.json({ success: true, data: { min: Math.round(s.min*hours), suggested: Math.round(s.avg*hours), max: Math.round(s.max*hours), currency:'USD', confidence: s.count>20?'high':'medium', sample_size: s.count, note:`Based on ${s.count} completed jobs` }});
  } catch (err) { next(err); }
};

exports.recommendations = async (req, res, next) => {
  try {
    const { category_id, city, budget, limit = 10 } = req.query;
    if (!category_id) return res.status(400).json({ success: false, message: 'category_id required' });
    const filter = { 'skills.category': new mongoose.Types.ObjectId(category_id) };
    if (city)   filter.city        = { $regex: city, $options: 'i' };
    if (budget) filter.hourly_rate = { $lte: parseFloat(budget) };
    const workers = await WorkerProfile.find(filter)
      .populate('user', 'full_name avatar_url city country')
      .sort({ reputation_score:-1, avg_rating:-1 })
      .limit(parseInt(limit)).lean();
    res.json({ success: true, data: workers });
  } catch (err) { next(err); }
};

const User = require('../models/User');
exports.adminDashboard = async (req, res, next) => {
  try {
    const { Booking, Payment } = require('../models/index');
    const [totalClients, totalWorkers, totalBookings, rev, newUsers, disputes] = await Promise.all([
      User.countDocuments({ role:'client' }), User.countDocuments({ role:'worker' }),
      Booking.countDocuments(),
      Payment.aggregate([{ $match:{ status:'released' } },{ $group:{ _id:null, total:{ $sum:'$platform_fee' } } }]),
      User.countDocuments({ createdAt:{ $gte: new Date(Date.now()-7*86400000) } }),
      Booking.countDocuments({ status:'disputed' }),
    ]);
    res.json({ success:true, data:{ stats:{ total_clients:totalClients, total_workers:totalWorkers, total_bookings:totalBookings, total_revenue:rev[0]?.total||0, new_users_week:newUsers, active_disputes:disputes }}});
  } catch (err) { next(err); }
};

exports.listUsers = async (req, res, next) => {
  try {
    const { role, page=1, limit=20, search } = req.query;
    const filter = { is_active:true };
    if (role)   filter.role = role;
    if (search) filter.$or  = [{ full_name:{ $regex:search,$options:'i' } },{ email:{ $regex:search,$options:'i' } }];
    const [users, total] = await Promise.all([
      User.find(filter).select('-password_hash').sort({ createdAt:-1 }).skip((parseInt(page)-1)*parseInt(limit)).limit(parseInt(limit)).lean(),
      User.countDocuments(filter),
    ]);
    res.json({ success:true, data:{ users, total } });
  } catch (err) { next(err); }
};

exports.banUser = async (req, res, next) => {
  try { await User.findByIdAndUpdate(req.params.id, { is_banned:true, ban_reason:req.body.reason }); res.json({ success:true, message:'User banned' }); }
  catch (err) { next(err); }
};

exports.verifyWorker = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findByIdAndUpdate(req.params.id, { verified_badge:true }, { new:true });
    if (worker) await User.findByIdAndUpdate(worker.user, { is_id_verified:true });
    res.json({ success:true, message:'Worker verified' });
  } catch (err) { next(err); }
};
