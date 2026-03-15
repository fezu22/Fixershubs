// controllers/mapController.js
const WorkerProfile  = require('../models/WorkerProfile');
const { InstantJob } = require('../models/new_models');
const { cache, TTL } = require('../config/redis');
const { sortByDistance, formatDistance } = require('../utils/geoUtils');

// GET /api/map/workers — workers within bounding box
exports.getWorkers = async (req, res, next) => {
  try {
    const { sw_lat, sw_lng, ne_lat, ne_lng, category, max_rate, min_rating } = req.query;
    if (!sw_lat || !sw_lng || !ne_lat || !ne_lng) {
      return res.status(400).json({ success:false, message:'Bounding box required (sw_lat,sw_lng,ne_lat,ne_lng)' });
    }

    const filter = {
      availability_status: { $ne: 'offline' },
      'location.coordinates': {
        $geoWithin: {
          $box: [
            [parseFloat(sw_lng), parseFloat(sw_lat)],
            [parseFloat(ne_lng), parseFloat(ne_lat)],
          ],
        },
      },
    };

    if (category)   filter['skills.category'] = category;
    if (max_rate)   filter.hourly_rate         = { $lte: parseFloat(max_rate) };
    if (min_rating) filter.avg_rating          = { $gte: parseFloat(min_rating) };

    const workers = await WorkerProfile.find(filter)
      .populate('user', 'full_name avatar_url is_id_verified')
      .populate('skills.category', 'name emoji slug')
      .select('user location availability_status hourly_rate avg_rating total_reviews reputation_score level verified_badge skills city')
      .limit(60).lean();

    // Map-optimized response (minimal data)
    const mapWorkers = workers.map(w => ({
      id:           w._id,
      name:         w.user?.full_name,
      avatar:       w.user?.avatar_url,
      lng:          w.location?.coordinates?.[0],
      lat:          w.location?.coordinates?.[1],
      status:       w.availability_status,
      rate:         w.hourly_rate,
      rating:       w.avg_rating,
      reviews:      w.total_reviews,
      score:        w.reputation_score,
      level:        w.level,
      verified:     w.verified_badge,
      city:         w.city,
      category:     w.skills?.[0]?.category?.name,
      category_emoji:w.skills?.[0]?.category?.emoji,
    }));

    res.json({ success:true, data: mapWorkers, count: mapWorkers.length });
  } catch (err) { next(err); }
};

// POST /api/map/worker/location — worker updates GPS
exports.updateLocation = async (req, res, next) => {
  try {
    const { latitude, longitude } = req.body;
    if (!latitude || !longitude) return res.status(400).json({ success:false, message:'Coordinates required' });

    const worker = await WorkerProfile.findOneAndUpdate(
      { user: req.user._id },
      { location: { type:'Point', coordinates:[parseFloat(longitude), parseFloat(latitude)] } },
      { new: true }
    );

    if (!worker) return res.status(404).json({ success:false, message:'Profile not found' });

    // Cache GPS for real-time map updates
    await cache.set(
      cache.buildKey('gps', worker._id.toString()),
      { lat: latitude, lng: longitude, ts: Date.now() },
      TTL.MAP_WORKERS
    );

    res.status(200).json({ success:true });
  } catch (err) { next(err); }
};

// GET /api/map/worker/:id/location
exports.getWorkerLocation = async (req, res, next) => {
  try {
    const cached = await cache.get(cache.buildKey('gps', req.params.id));
    if (cached) return res.json({ success:true, data: cached, source:'cache' });

    const worker = await WorkerProfile.findById(req.params.id).select('location').lean();
    if (!worker?.location?.coordinates) return res.status(404).json({ success:false, message:'Location not available' });

    res.json({ success:true, data: {
      lat: worker.location.coordinates[1],
      lng: worker.location.coordinates[0],
    }});
  } catch (err) { next(err); }
};

// GET /api/map/instant-jobs — urgent jobs on map
exports.getInstantJobs = async (req, res, next) => {
  try {
    const { sw_lat, sw_lng, ne_lat, ne_lng } = req.query;
    const filter = {
      status:     'open',
      expires_at: { $gt: new Date() },
    };

    if (sw_lat && ne_lat) {
      filter['location.coordinates'] = {
        $geoWithin: {
          $box: [[parseFloat(sw_lng), parseFloat(sw_lat)], [parseFloat(ne_lng), parseFloat(ne_lat)]],
        },
      };
    }

    const jobs = await InstantJob.find(filter)
      .populate('category', 'name emoji')
      .select('title location category budget_min budget_max urgency expires_at responses')
      .limit(30).lean();

    res.json({ success:true, data: jobs });
  } catch (err) { next(err); }
};
