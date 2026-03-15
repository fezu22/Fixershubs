// controllers/workerController.js
const User          = require('../models/User');
const WorkerProfile = require('../models/WorkerProfile');
const { Notification } = require('../models/index');

// GET /api/workers — search with filters
exports.search = async (req, res, next) => {
  try {
    const {
      category, city, country, min_rate, max_rate,
      min_rating, availability, sort = 'reputation',
      page = 1, limit = 20,
    } = req.query;

    const filter = {};
    if (city)         filter.city               = { $regex: city, $options: 'i' };
    if (country)      filter.country            = { $regex: country, $options: 'i' };
    if (min_rate)     filter.hourly_rate        = { $gte: parseFloat(min_rate) };
    if (max_rate)     filter.hourly_rate        = { ...filter.hourly_rate, $lte: parseFloat(max_rate) };
    if (min_rating)   filter.avg_rating         = { $gte: parseFloat(min_rating) };
    if (availability) filter.availability_status= availability;
    if (category)     filter['skills.category'] = category;  // ObjectId string

    const sortMap = {
      reputation: { reputation_score: -1 },
      rating:     { avg_rating: -1 },
      price_asc:  { hourly_rate: 1 },
      price_desc: { hourly_rate: -1 },
      jobs:       { jobs_completed: -1 },
    };

    const skip  = (parseInt(page) - 1) * parseInt(limit);
    const [workers, total] = await Promise.all([
      WorkerProfile.find(filter)
        .populate('user', 'full_name avatar_url city country is_id_verified')
        .populate('skills.category', 'name emoji slug')
        .sort({ is_featured: -1, ...(sortMap[sort] || sortMap.reputation) })
        .skip(skip).limit(parseInt(limit)).lean(),
      WorkerProfile.countDocuments(filter),
    ]);

    res.json({ success: true, data: { workers, total, page: parseInt(page), limit: parseInt(limit) } });
  } catch (err) { next(err); }
};

// GET /api/workers/:id — public profile
exports.getProfile = async (req, res, next) => {
  try {
    const profile = await WorkerProfile.findById(req.params.id)
      .populate('user', 'full_name avatar_url city country is_id_verified phone')
      .populate('skills.category', 'name emoji slug')
      .lean();
    if (!profile) return res.status(404).json({ success: false, message: 'Worker not found' });

    // Get recent reviews
    const { Review } = require('../models/index');
    const reviews = await Review.find({ reviewee: profile.user._id, is_visible: true })
      .populate('reviewer', 'full_name avatar_url')
      .sort({ createdAt: -1 }).limit(10).lean();

    res.json({ success: true, data: { ...profile, reviews } });
  } catch (err) { next(err); }
};

// POST /api/workers/profile — create
exports.createProfile = async (req, res, next) => {
  try {
    const exists = await WorkerProfile.findOne({ user: req.user._id });
    if (exists) return res.status(409).json({ success: false, message: 'Profile already exists' });

    const profile = await WorkerProfile.create({ user: req.user._id, ...req.body });
    // Update user role to worker
    await User.findByIdAndUpdate(req.user._id, { role: 'worker' });
    res.status(201).json({ success: true, data: profile });
  } catch (err) { next(err); }
};

// PATCH /api/workers/profile — update
exports.updateProfile = async (req, res, next) => {
  try {
    const profile = await WorkerProfile.findOneAndUpdate(
      { user: req.user._id },
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });
    res.json({ success: true, data: profile });
  } catch (err) { next(err); }
};

// PATCH /api/workers/availability
exports.setAvailability = async (req, res, next) => {
  try {
    const { status } = req.body;
    const profile = await WorkerProfile.findOneAndUpdate(
      { user: req.user._id },
      { availability_status: status },
      { new: true }
    );
    res.json({ success: true, data: { availability_status: profile.availability_status } });
  } catch (err) { next(err); }
};

// GET /api/workers/dashboard/stats
exports.getDashboard = async (req, res, next) => {
  try {
    const profile = await WorkerProfile.findOne({ user: req.user._id });
    if (!profile) return res.status(404).json({ success: false, message: 'Profile not found' });

    const { Booking, Payment } = require('../models/index');

    const [jobs, earnings, pendingJobs] = await Promise.all([
      Booking.aggregate([
        { $match: { worker: profile._id } },
        { $group: {
          _id: null,
          completed: { $sum: { $cond: [{ $eq: ['$status','confirmed'] }, 1, 0] } },
          active:    { $sum: { $cond: [{ $in: ['$status',['pending','accepted','in_progress']] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $regexMatch: { input:'$status', regex:/cancelled/ } }, 1, 0] } },
        }},
      ]),
      Payment.aggregate([
        { $match: { payee: profile._id, status: 'released' } },
        { $group: {
          _id: null,
          total:      { $sum: '$worker_net' },
          this_month: {
            $sum: {
              $cond: [{
                $gte: ['$updatedAt', new Date(new Date().getFullYear(), new Date().getMonth(), 1)]
              }, '$worker_net', 0]
            }
          },
        }},
      ]),
      Booking.find({ worker: profile._id, status: { $in: ['pending','accepted','in_progress'] } })
        .populate('client', 'full_name avatar_url')
        .populate('category', 'name emoji')
        .sort({ scheduled_at: 1 }).limit(10).lean(),
    ]);

    res.json({ success: true, data: {
      profile,
      jobs:        jobs[0]     || { completed:0, active:0, cancelled:0 },
      earnings:    earnings[0] || { total:0, this_month:0 },
      pendingJobs,
    }});
  } catch (err) { next(err); }
};

// POST /api/workers/skills — add skills
exports.addSkills = async (req, res, next) => {
  try {
    const { skills } = req.body;
    const profile = await WorkerProfile.findOneAndUpdate(
      { user: req.user._id },
      { $addToSet: { skills: { $each: skills } } },
      { new: true }
    );
    res.json({ success: true, data: profile?.skills });
  } catch (err) { next(err); }
};
