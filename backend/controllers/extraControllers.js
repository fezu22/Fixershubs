// controllers/portfolioController.js
const { Portfolio } = require('../models/new_models');
const WorkerProfile = require('../models/WorkerProfile');

exports.create = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Profile not found' });
    const item = await Portfolio.create({ worker: worker._id, ...req.body });
    res.status(201).json({ success:true, data: item });
  } catch (err) { next(err); }
};

exports.getWorkerPortfolio = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findById(req.params.worker_id);
    if (!worker) return res.status(404).json({ success:false, message:'Worker not found' });
    const items = await Portfolio.find({ worker: worker._id, is_visible:true })
      .populate('category','name emoji').sort({ is_featured:-1, createdAt:-1 }).lean();
    res.json({ success:true, data: items });
  } catch (err) { next(err); }
};

exports.getMine = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    const items  = await Portfolio.find({ worker: worker?._id })
      .populate('category','name emoji').sort({ createdAt:-1 }).lean();
    res.json({ success:true, data: items });
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    const item   = await Portfolio.findOneAndUpdate({ _id:req.params.id, worker:worker?._id }, req.body, { new:true });
    if (!item) return res.status(404).json({ success:false, message:'Not found' });
    res.json({ success:true, data: item });
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    await Portfolio.findOneAndDelete({ _id:req.params.id, worker:worker?._id });
    res.json({ success:true, message:'Deleted' });
  } catch (err) { next(err); }
};

exports.like = async (req, res, next) => {
  try {
    const item = await Portfolio.findByIdAndUpdate(req.params.id, { $inc:{ likes:1 } }, { new:true });
    res.json({ success:true, data:{ likes: item.likes } });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────
// controllers/referralController.js
const { Referral, Credit } = require('../models/new_models');
const User                 = require('../models/User');
const { sendReferralReward } = require('../services/emailService');
const crypto               = require('crypto');

const generateCode = (userId) =>
  (crypto.createHash('md5').update(userId + Date.now()).digest('hex').slice(0,8)).toUpperCase();

exports.getMyCode = async (req, res, next) => {
  try {
    let ref = await Referral.findOne({ referrer: req.user._id, referred:null }).lean();
    if (!ref) {
      ref = await Referral.create({ referrer: req.user._id, code: generateCode(req.user._id.toString()) });
    }
    const stats = await Referral.countDocuments({ referrer: req.user._id, status:{ $in:['completed','rewarded'] } });
    const earned= await Credit.aggregate([
      { $match: { user: req.user._id, source:'referral', type:'earned' } },
      { $group: { _id:null, total:{ $sum:'$amount' } } },
    ]);
    res.json({ success:true, data: {
      code:       ref.code,
      link:       `${process.env.CLIENT_URL}/register?ref=${ref.code}`,
      total_refs: stats,
      total_earned: earned[0]?.total || 0,
    }});
  } catch (err) { next(err); }
};

exports.applyCode = async (req, res, next) => {
  try {
    const { code } = req.body;
    const ref = await Referral.findOne({ code: code?.toUpperCase() });
    if (!ref) return res.status(404).json({ success:false, message:'Invalid referral code' });
    if (ref.referrer.equals(req.user._id)) return res.status(400).json({ success:false, message:'Cannot use your own code' });

    // Check if user already used a code
    const used = await Referral.findOne({ referred: req.user._id });
    if (used) return res.status(409).json({ success:false, message:'Referral code already applied' });

    // Create a new referral record linking this user
    await Referral.create({
      referrer:       ref.referrer,
      referred:       req.user._id,
      code:           generateCode(req.user._id.toString()),
      status:         'registered',
      reward_amount:  10,
      referrer_reward:10,
    });

    // Grant new user welcome credit
    await Credit.create({
      user:        req.user._id,
      amount:      10,
      type:        'earned',
      source:      'referral',
      description: 'Welcome credit from referral',
      expires_at:  new Date(Date.now() + 90 * 86400000),
    });

    res.json({ success:true, message:'Referral code applied! $10 credit added to your account.' });
  } catch (err) { next(err); }
};

// Called when a referred user completes their first booking
exports.processReferralCompletion = async (userId, bookingId) => {
  try {
    const ref = await Referral.findOne({ referred: userId, status:'registered' });
    if (!ref) return;

    ref.status          = 'rewarded';
    ref.trigger_booking = bookingId;
    ref.credited_at     = new Date();
    await ref.save();

    // Credit referrer
    await Credit.create({
      user:        ref.referrer,
      amount:      ref.referrer_reward,
      type:        'earned',
      source:      'referral',
      description: 'Referral reward — friend completed first booking',
      reference_id:bookingId,
    });

    const referrer = await User.findById(ref.referrer);
    if (referrer) await sendReferralReward(referrer, ref.referrer_reward).catch(() => {});
  } catch (e) {
    console.warn('Referral processing error:', e.message);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const refs    = await Referral.find({ referrer: req.user._id, referred:{ $ne:null } })
      .populate('referred','full_name createdAt').lean();
    const balance = await Credit.aggregate([
      { $match: { user: req.user._id } },
      { $group: { _id:'$type', total:{ $sum:'$amount' } } },
    ]);
    const earned = balance.find(b => b._id === 'earned')?.total || 0;
    const spent  = balance.find(b => b._id === 'spent')?.total  || 0;
    res.json({ success:true, data: { refs, balance:{ earned, spent, available: earned-spent } } });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────
// controllers/favoriteController.js
const { Favorite } = require('../models/new_models');
const WP           = require('../models/WorkerProfile');

exports.save = async (req, res, next) => {
  try {
    const worker = await WP.findById(req.params.worker_id);
    if (!worker) return res.status(404).json({ success:false, message:'Worker not found' });
    await Favorite.create({ client: req.user._id, worker: worker._id });
    res.status(201).json({ success:true, message:'Saved' });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ success:false, message:'Already saved' });
    next(err);
  }
};

exports.unsave = async (req, res, next) => {
  try {
    const worker = await WP.findById(req.params.worker_id);
    await Favorite.findOneAndDelete({ client: req.user._id, worker: worker?._id });
    res.json({ success:true, message:'Removed from saved' });
  } catch (err) { next(err); }
};

exports.listMine = async (req, res, next) => {
  try {
    const favs = await Favorite.find({ client: req.user._id })
      .populate({ path:'worker', populate:{ path:'user', select:'full_name avatar_url city' } })
      .sort({ createdAt:-1 }).lean();
    res.json({ success:true, data: favs.map(f => f.worker) });
  } catch (err) { next(err); }
};

exports.check = async (req, res, next) => {
  try {
    const worker  = await WP.findById(req.params.worker_id);
    const isSaved = await Favorite.exists({ client: req.user._id, worker: worker?._id });
    res.json({ success:true, data:{ is_saved: !!isSaved } });
  } catch (err) { next(err); }
};

// ─────────────────────────────────────────────────────────────────
// controllers/availabilityController.js
const { Availability } = require('../models/new_models');
const WP2              = require('../models/WorkerProfile');

exports.get = async (req, res, next) => {
  try {
    const worker = await WP2.findById(req.params.worker_id);
    if (!worker) return res.status(404).json({ success:false, message:'Not found' });
    const avail = await Availability.findOne({ worker: worker._id }).lean();
    res.json({ success:true, data: avail || { weekly_schedule:[], blocked_dates:[] } });
  } catch (err) { next(err); }
};

exports.set = async (req, res, next) => {
  try {
    const worker = await WP2.findOne({ user: req.user._id });
    const avail  = await Availability.findOneAndUpdate(
      { worker: worker?._id },
      { worker: worker?._id, ...req.body },
      { new:true, upsert:true, runValidators:true }
    );
    res.json({ success:true, data: avail });
  } catch (err) { next(err); }
};

exports.blockDate = async (req, res, next) => {
  try {
    const worker = await WP2.findOne({ user: req.user._id });
    const avail  = await Availability.findOneAndUpdate(
      { worker: worker?._id },
      { $push:{ blocked_dates: req.body } },
      { new:true, upsert:true }
    );
    res.json({ success:true, data: avail });
  } catch (err) { next(err); }
};

exports.unblockDate = async (req, res, next) => {
  try {
    const worker = await WP2.findOne({ user: req.user._id });
    await Availability.findOneAndUpdate(
      { worker: worker?._id },
      { $pull:{ blocked_dates:{ _id: req.params.id } } }
    );
    res.json({ success:true, message:'Date unblocked' });
  } catch (err) { next(err); }
};

exports.getSlots = async (req, res, next) => {
  try {
    const { worker_id, date } = req.query;
    const worker = await WP2.findById(worker_id);
    const avail  = await Availability.findOne({ worker: worker?._id }).lean();
    if (!avail) return res.json({ success:true, data:{ available:true, slots:[] } });

    const d        = new Date(date);
    const dayOfWeek= d.getDay();
    const schedule = avail.weekly_schedule.find(s => s.day === dayOfWeek && s.is_active);
    const isBlocked= avail.blocked_dates.some(b => new Date(b.date).toDateString() === d.toDateString());

    res.json({ success:true, data: {
      available: !!schedule && !isBlocked,
      slots:     isBlocked ? [] : (schedule?.slots || []),
      is_blocked:isBlocked,
    }});
  } catch (err) { next(err); }
};

module.exports = module.exports;
