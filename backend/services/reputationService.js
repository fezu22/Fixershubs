// services/reputationService.js
// Runs daily via cron — calculates scores and promotes/demotes worker levels

const WorkerProfile = require('../models/WorkerProfile');
const { Booking, Review, Dispute } = require('../models');
const { cache, TTL } = require('../config/redis');
const logger = require('../utils/logger');

// ── Level thresholds ──────────────────────────────────────────────
const LEVELS = {
  new_worker: { label: 'New Worker',    min_jobs:0,   min_rating:0,   min_completion:0,   min_days:0   },
  level_1:    { label: 'Level 1',       min_jobs:10,  min_rating:4.0, min_completion:0.90,min_days:14  },
  level_2:    { label: 'Level 2',       min_jobs:50,  min_rating:4.5, min_completion:0.95,min_days:60  },
  top_rated:  { label: 'Top Rated',     min_jobs:200, min_rating:4.8, min_completion:0.98,min_days:180, max_disputes:0 },
  elite_pro:  { label: 'Elite Pro',     min_jobs:500, min_rating:4.9, min_completion:0.99,min_days:365, max_disputes:0, requires_invitation:true },
};

// ── Reputation score formula ──────────────────────────────────────
const calculateReputationScore = (profile, stats) => {
  const {
    avg_rating = 0,
    completion_rate = 100,
    response_rate = 100,
    jobs_completed = 0,
    experience_years = 0,
    verified_badge = false,
    disputes_raised = 0,
    response_time_avg = 60,
  } = { ...profile, ...stats };

  const ratingScore      = (avg_rating / 5) * 35;
  const completionScore  = (Math.min(completion_rate, 100) / 100) * 20;
  const responseScore    = (Math.min(response_rate, 100) / 100) * 15;
  const qualityScore     = Math.min(jobs_completed / 500, 1) * 10;
  const experienceScore  = Math.min((experience_years * 2 + Math.log1p(jobs_completed)), 10);
  const verifiedBonus    = verified_badge ? 5 : 0;
  const responseTimeBonus= Math.max(0, (1 - response_time_avg / 120)) * 5;
  const disputePenalty   = Math.min(disputes_raised * 5, 20);

  const raw = ratingScore + completionScore + responseScore +
              qualityScore + experienceScore + verifiedBonus +
              responseTimeBonus - disputePenalty;

  return Math.max(0, Math.min(100, Math.round(raw)));
};

// ── Determine correct level ───────────────────────────────────────
const determineLevel = (profile, daysSinceJoined, openDisputes) => {
  const { jobs_completed = 0, avg_rating = 0, completion_rate = 100 } = profile;
  const cRate = completion_rate / 100;

  if (jobs_completed >= 500 && avg_rating >= 4.9 && cRate >= 0.99 &&
      daysSinceJoined >= 365 && openDisputes === 0) return 'elite_pro';

  if (jobs_completed >= 200 && avg_rating >= 4.8 && cRate >= 0.98 &&
      daysSinceJoined >= 180 && openDisputes === 0) return 'top_rated';

  if (jobs_completed >= 50 && avg_rating >= 4.5 && cRate >= 0.95 &&
      daysSinceJoined >= 60) return 'level_2';

  if (jobs_completed >= 10 && avg_rating >= 4.0 && cRate >= 0.90 &&
      daysSinceJoined >= 14) return 'level_1';

  return 'new_worker';
};

// ── Run for all workers ───────────────────────────────────────────
const runForAll = async () => {
  logger.info('Starting reputation calculation for all workers...');
  const workers = await WorkerProfile.find({}).lean();
  let updated = 0;

  for (const w of workers) {
    try {
      const [bookingStats, disputeCount] = await Promise.all([
        Booking.aggregate([
          { $match: { worker: w._id } },
          { $group: {
            _id: null,
            total:      { $sum: 1 },
            completed:  { $sum: { $cond: [{ $eq: ['$status','confirmed'] }, 1, 0] } },
          }},
        ]),
        Dispute.countDocuments({ booking: { $in: await Booking.find({ worker: w._id }).distinct('_id') }, status: { $in: ['open','under_review'] } }),
      ]);

      const stats  = bookingStats[0] || { total: 0, completed: 0 };
      const completionRate = stats.total > 0 ? (stats.completed / stats.total) * 100 : 100;
      const daysSince      = Math.floor((Date.now() - new Date(w.createdAt)) / 86400000);
      const newScore       = calculateReputationScore(w, { completion_rate: completionRate });
      const newLevel       = determineLevel({ ...w, completion_rate: completionRate }, daysSince, disputeCount);

      await WorkerProfile.findByIdAndUpdate(w._id, {
        reputation_score: newScore,
        level:            newLevel,
        completion_rate:  Math.round(completionRate),
      });

      // Invalidate cache
      await cache.del(cache.buildKey('worker', w._id.toString()));

      updated++;
    } catch (e) {
      logger.warn(`Reputation calc failed for worker ${w._id}: ${e.message}`);
    }
  }

  logger.info(`Reputation updated for ${updated}/${workers.length} workers`);
};

// ── Run for a single worker (on-demand) ──────────────────────────
const runForWorker = async (workerId) => {
  const w = await WorkerProfile.findById(workerId);
  if (!w) return;

  const [bookingStats, disputeCount] = await Promise.all([
    Booking.aggregate([
      { $match: { worker: w._id } },
      { $group: { _id: null, total: { $sum: 1 }, completed: { $sum: { $cond: [{ $eq: ['$status','confirmed'] }, 1, 0] } } } },
    ]),
    Dispute.countDocuments({ booking: { $in: await Booking.find({ worker: w._id }).distinct('_id') }, status: 'open' }),
  ]);

  const stats  = bookingStats[0] || { total: 0, completed: 0 };
  const completionRate = stats.total > 0 ? (stats.completed / stats.total) * 100 : 100;
  const daysSince      = Math.floor((Date.now() - new Date(w.createdAt)) / 86400000);
  const newScore       = calculateReputationScore(w, { completion_rate: completionRate });
  const newLevel       = determineLevel({ ...w, completion_rate: completionRate }, daysSince, disputeCount);

  await WorkerProfile.findByIdAndUpdate(workerId, {
    reputation_score: newScore,
    level:            newLevel,
    completion_rate:  Math.round(completionRate),
  });

  await cache.del(cache.buildKey('worker', workerId.toString()));
  return { score: newScore, level: newLevel };
};

module.exports = { runForAll, runForWorker, calculateReputationScore, determineLevel, LEVELS };
