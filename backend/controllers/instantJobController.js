// controllers/instantJobController.js
const { InstantJob }   = require('../models/new_models');
const WorkerProfile    = require('../models/WorkerProfile');
const User             = require('../models/User');
const { nearQuery }    = require('../utils/geoUtils');
const { notifyInstantJobNearby } = require('../services/pushService');
const { Subscription } = require('../models/new_models');

const MAX_RADIUS_KM  = parseFloat(process.env.MAX_INSTANT_JOB_RADIUS_KM) || 15;
const EXPIRY_HOURS   = parseFloat(process.env.INSTANT_JOB_EXPIRY_HOURS)  || 2;
const MAX_NOTIFY     = 25;

// POST /api/instant-jobs
exports.create = async (req, res, next) => {
  try {
    const { title, description, category_id, latitude, longitude, address, city,
            budget_min, budget_max, urgency = 'today', images = [] } = req.body;

    const expiresAt = new Date(Date.now() + EXPIRY_HOURS * 3600000);

    const job = await InstantJob.create({
      client: req.user._id,
      category: category_id,
      title, description, images,
      location: {
        type: 'Point',
        coordinates: [parseFloat(longitude), parseFloat(latitude)],
        address, city,
      },
      budget_min, budget_max, urgency,
      expires_at: expiresAt,
    });

    // Find nearby available workers
    const nearbyWorkers = await WorkerProfile.find({
      'skills.category': category_id,
      availability_status: 'available',
      location: nearQuery(parseFloat(longitude), parseFloat(latitude), MAX_RADIUS_KM),
    }).populate('user', '_id fcm_token').limit(MAX_NOTIFY).lean();

    if (nearbyWorkers.length) {
      const workerIds = nearbyWorkers.map(w => w.user._id);
      // Update job with notified workers
      await InstantJob.findByIdAndUpdate(job._id, { notified_workers: nearbyWorkers.map(w => w._id) });
      // Push notification
      await notifyInstantJobNearby(workerIds, title, '1-15');

      // Emit via Socket.IO
      const io = req.app.get('io');
      if (io) {
        nearbyWorkers.forEach(w => {
          io.to(`user:${w.user._id}`).emit('instant_job', {
            id:          job._id,
            title,
            category:    category_id,
            budget_min,  budget_max,
            urgency,
            city,
            expires_at:  expiresAt,
          });
        });
      }
    }

    res.status(201).json({
      success: true,
      data: { ...job.toObject(), workers_notified: nearbyWorkers.length },
    });
  } catch (err) { next(err); }
};

// GET /api/instant-jobs/nearby  (workers see nearby open jobs)
exports.getNearby = async (req, res, next) => {
  try {
    const { latitude, longitude, radius = MAX_RADIUS_KM, category } = req.query;
    if (!latitude || !longitude) return res.status(400).json({ success:false, message:'Location required' });

    const filter = {
      status: 'open',
      expires_at: { $gt: new Date() },
      location: nearQuery(parseFloat(longitude), parseFloat(latitude), parseFloat(radius)),
    };
    if (category) filter.category = category;

    const jobs = await InstantJob.find(filter)
      .populate('client',   'full_name avatar_url')
      .populate('category', 'name emoji')
      .sort({ urgency: 1, createdAt: -1 })
      .limit(20).lean();

    res.json({ success: true, data: jobs });
  } catch (err) { next(err); }
};

// GET /api/instant-jobs/my  (client sees their jobs)
exports.getMine = async (req, res, next) => {
  try {
    const jobs = await InstantJob.find({ client: req.user._id })
      .populate('category',         'name emoji')
      .populate('assigned_worker',  'user')
      .sort({ createdAt: -1 }).limit(20).lean();
    res.json({ success: true, data: jobs });
  } catch (err) { next(err); }
};

// POST /api/instant-jobs/:id/respond  (worker responds)
exports.respond = async (req, res, next) => {
  try {
    const { message, price, eta_mins } = req.body;
    const job = await InstantJob.findById(req.params.id);
    if (!job || job.status !== 'open') return res.status(400).json({ success:false, message:'Job not available' });
    if (new Date() > job.expires_at) return res.status(400).json({ success:false, message:'Job has expired' });

    const worker = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success:false, message:'Worker profile not found' });

    // Check if already responded
    const alreadyResponded = job.responses.some(r => r.worker.equals(worker._id));
    if (alreadyResponded) return res.status(409).json({ success:false, message:'Already responded' });

    job.responses.push({ worker: worker._id, message, price, eta_mins });
    await job.save();

    // Notify client via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${job.client}`).emit('instant_job_response', {
        job_id:   job._id,
        worker_id:worker._id,
        message, price, eta_mins,
        worker_name:req.user.full_name,
        worker_rating: worker.avg_rating,
      });
    }

    res.status(201).json({ success:true, message:'Response submitted' });
  } catch (err) { next(err); }
};

// PATCH /api/instant-jobs/:id/assign  (client picks a worker)
exports.assign = async (req, res, next) => {
  try {
    const { worker_id } = req.body;
    const job = await InstantJob.findOne({ _id: req.params.id, client: req.user._id });
    if (!job || job.status !== 'open') return res.status(400).json({ success:false, message:'Job not available' });

    job.status          = 'assigned';
    job.assigned_worker = worker_id;
    await job.save();

    const io = req.app.get('io');
    if (io) io.to(`worker:${worker_id}`).emit('instant_job_assigned', { job_id: job._id });

    res.json({ success:true, data: job });
  } catch (err) { next(err); }
};

// GET /api/instant-jobs/live  (SSE stream)
exports.liveStream = (req, res, next) => {
  res.setHeader('Content-Type',   'text/event-stream');
  res.setHeader('Cache-Control',  'no-cache');
  res.setHeader('Connection',     'keep-alive');
  res.flushHeaders?.();

  const { latitude, longitude, category } = req.query;

  const sendUpdate = async () => {
    try {
      const jobs = await InstantJob.find({
        status: 'open',
        expires_at: { $gt: new Date() },
        ...(latitude && longitude ? { location: nearQuery(parseFloat(longitude), parseFloat(latitude), MAX_RADIUS_KM) } : {}),
        ...(category ? { category } : {}),
      }).populate('category','name emoji').limit(10).lean();

      res.write(`data: ${JSON.stringify({ jobs, count: jobs.length })}\n\n`);
    } catch {}
  };

  sendUpdate();
  const interval = setInterval(sendUpdate, 15000);
  req.on('close', () => clearInterval(interval));
};
