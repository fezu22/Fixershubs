// controllers/gigController.js
const { Gig }           = require('../models/new_models');
const WorkerProfile     = require('../models/WorkerProfile');
const { cache, TTL }    = require('../config/redis');
const { invalidateGig, invalidateWorker } = require('../middleware/cache');
const aiService         = require('../services/aiService');
const { upload }        = require('../config/cloudinary');

// POST /api/gigs
exports.create = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Worker profile required' });

    // Subscription gig limit check
    const { Subscription } = require('../models/new_models');
    const sub    = await Subscription.findOne({ worker: worker._id }).lean();
    const plan   = sub?.plan || 'free';
    const limits = { free:3, pro:15, elite:9999 };
    const activeCount = await Gig.countDocuments({ worker: worker._id, is_active:true });
    if (activeCount >= limits[plan]) {
      return res.status(403).json({ success:false, message:`Your ${plan} plan allows max ${limits[plan]} active gigs`, upgrade_required:true });
    }

    const gig = await Gig.create({ worker: worker._id, ...req.body });
    await invalidateWorker(worker._id.toString());
    res.status(201).json({ success:true, data: gig });
  } catch (err) { next(err); }
};

// GET /api/gigs — search marketplace
exports.list = async (req, res, next) => {
  try {
    const { q, category, min_price, max_price, min_rating, sort = 'relevance', page = 1, limit = 20 } = req.query;
    const cacheKey = cache.buildKey('gigs:search', JSON.stringify(req.query));
    const cached   = await cache.get(cacheKey);
    if (cached) return res.json({ ...cached, _cached:true });

    const filter = { is_active:true, is_paused:false };
    if (category) filter.category = category;
    if (min_rating) filter.avg_rating = { $gte: parseFloat(min_rating) };

    // Price filter on packages
    if (min_price || max_price) {
      filter['packages.price'] = {};
      if (min_price) filter['packages.price'].$gte = parseFloat(min_price);
      if (max_price) filter['packages.price'].$lte = parseFloat(max_price);
    }

    let dbQuery = Gig.find(filter)
      .populate('worker', 'user hourly_rate avg_rating total_reviews verified_badge reputation_score level city country availability_status')
      .populate({ path:'worker', populate:{ path:'user', select:'full_name avatar_url' } })
      .populate('category', 'name emoji slug');

    if (q) {
      dbQuery = Gig.find({ ...filter, $text: { $search: q } }, { score: { $meta:'textScore' } })
        .populate('worker', 'user hourly_rate avg_rating verified_badge reputation_score level city country availability_status')
        .populate({ path:'worker', populate:{ path:'user', select:'full_name avatar_url' } })
        .populate('category', 'name emoji slug');
    }

    const sortMap = {
      relevance:  q ? { score: { $meta:'textScore' } } : { is_promoted:-1, reputation_score:-1 },
      rating:     { avg_rating:-1, total_reviews:-1 },
      price_asc:  { 'packages.price':1 },
      price_desc: { 'packages.price':-1 },
      newest:     { createdAt:-1 },
      popular:    { orders_count:-1 },
    };

    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const [gigs, total] = await Promise.all([
      dbQuery.sort(sortMap[sort] || sortMap.relevance).skip(skip).limit(parseInt(limit)).lean(),
      Gig.countDocuments(filter),
    ]);

    const result = { success:true, data:{ gigs, total, page:parseInt(page), limit:parseInt(limit) } };
    await cache.set(cacheKey, result, TTL.WORKER_SEARCH);
    res.json(result);
  } catch (err) { next(err); }
};

// GET /api/gigs/my
exports.listMine = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Profile not found' });
    const gigs = await Gig.find({ worker: worker._id })
      .populate('category','name emoji').sort({ createdAt:-1 }).lean();
    res.json({ success:true, data: gigs });
  } catch (err) { next(err); }
};

// GET /api/gigs/:id
exports.getById = async (req, res, next) => {
  try {
    const cacheKey = cache.buildKey('gig', req.params.id);
    const cached   = await cache.get(cacheKey);
    if (cached) return res.json({ ...cached, _cached:true });

    const gig = await Gig.findById(req.params.id)
      .populate('worker')
      .populate({ path:'worker', populate:{ path:'user', select:'full_name avatar_url city country is_id_verified phone' } })
      .populate('category','name emoji slug').lean();

    if (!gig || !gig.is_active) return res.status(404).json({ success:false, message:'Gig not found' });

    // Increment views async
    Gig.findByIdAndUpdate(req.params.id, { $inc:{ views:1 } }).catch(()=>{});

    const result = { success:true, data: gig };
    await cache.set(cacheKey, result, TTL.GIG_DETAIL);
    res.json(result);
  } catch (err) { next(err); }
};

// PATCH /api/gigs/:id
exports.update = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    const gig    = await Gig.findOne({ _id: req.params.id, worker: worker?._id });
    if (!gig) return res.status(404).json({ success:false, message:'Gig not found' });

    Object.assign(gig, req.body);
    await gig.save();
    await invalidateGig(req.params.id);
    res.json({ success:true, data: gig });
  } catch (err) { next(err); }
};

// DELETE /api/gigs/:id
exports.remove = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    await Gig.findOneAndDelete({ _id: req.params.id, worker: worker?._id });
    await invalidateGig(req.params.id);
    res.json({ success:true, message:'Gig deleted' });
  } catch (err) { next(err); }
};

// PATCH /api/gigs/:id/pause
exports.togglePause = async (req, res, next) => {
  try {
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    const gig    = await Gig.findOne({ _id: req.params.id, worker: worker?._id });
    if (!gig) return res.status(404).json({ success:false, message:'Not found' });
    gig.is_paused = !gig.is_paused;
    gig.paused_at = gig.is_paused ? new Date() : null;
    await gig.save();
    await invalidateGig(req.params.id);
    res.json({ success:true, data:{ is_paused: gig.is_paused } });
  } catch (err) { next(err); }
};

// POST /api/gigs/ai-generate — AI description generator
exports.aiGenerate = async (req, res, next) => {
  try {
    const { category, skills, experience_years } = req.body;
    const profile = await WorkerProfile.findOne({ user: req.user._id })
      .populate('user','full_name city country').lean();

    const description = await aiService.generateGigDescription({
      category,
      skills:           skills || profile?.skills?.map(s => s.skill_name) || [],
      experience_years: experience_years || profile?.experience_years || 1,
      city:             profile?.city || profile?.user?.city || '',
      country:          profile?.country || profile?.user?.country || '',
      worker_name:      profile?.user?.full_name || req.user.full_name,
    });

    if (!description) return res.status(503).json({ success:false, message:'AI generation unavailable' });
    res.json({ success:true, data:{ description, ai_generated:true } });
  } catch (err) { next(err); }
};
