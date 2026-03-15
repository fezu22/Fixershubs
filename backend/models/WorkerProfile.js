// models/WorkerProfile.js
const mongoose = require('mongoose');

const workerProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

  bio:              { type: String, default: '' },
  experience_years: { type: Number, default: 0 },
  hourly_rate:      { type: Number, required: true, default: 20 },
  min_job_price:    { type: Number, default: 10 },
  currency:         { type: String, default: 'USD' },

  // Skills & categories
  skills: [{
    category:   { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
    skill_name: { type: String },
    is_primary: { type: Boolean, default: false },
  }],

  // Availability
  availability_status: {
    type: String,
    enum: ['available','busy','offline'],
    default: 'offline',
  },

  // Stats (updated by triggers/hooks)
  avg_rating:       { type: Number, default: 0, min: 0, max: 5 },
  total_reviews:    { type: Number, default: 0 },
  jobs_completed:   { type: Number, default: 0 },
  jobs_cancelled:   { type: Number, default: 0 },
  reputation_score: { type: Number, default: 0, min: 0, max: 100 },
  response_time_avg:{ type: Number, default: 0 },  // minutes
  completion_rate:  { type: Number, default: 100 },

  // Trust
  verified_badge:  { type: Boolean, default: false },
  is_featured:     { type: Boolean, default: false },
  featured_until:  { type: Date, default: null },

  // Subscription
  subscription_tier: { type: String, enum: ['free','pro','enterprise'], default: 'free' },

  // Portfolio
  portfolio_urls: [{ type: String }],

  // Location
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },  // [lng, lat]
  },
  city:              { type: String, default: '' },
  country:           { type: String, default: '' },
  service_radius_km: { type: Number, default: 20 },

  // Payments
  stripe_account_id: { type: String, default: null },
  paypal_email:      { type: String, default: null },
  total_earnings:    { type: Number, default: 0 },
  pending_payout:    { type: Number, default: 0 },

  // Schedule
  schedule: [{
    day_of_week: { type: Number, min: 0, max: 6 },
    start_time:  { type: String },
    end_time:    { type: String },
    is_active:   { type: Boolean, default: true },
  }],

}, { timestamps: true });

// Geo index for location-based search
workerProfileSchema.index({ location: '2dsphere' });
workerProfileSchema.index({ avg_rating: -1 });
workerProfileSchema.index({ reputation_score: -1 });
workerProfileSchema.index({ availability_status: 1 });
workerProfileSchema.index({ is_featured: 1 });

// ── Recompute reputation score ────────────────────────────
workerProfileSchema.methods.computeReputation = function () {
  const ratingScore     = (this.avg_rating / 5) * 40;
  const jobsScore       = Math.min(this.jobs_completed / 100, 1) * 20;
  const completionScore = (this.completion_rate / 100) * 20;
  const responseScore   = Math.max(0, (1 - this.response_time_avg / 60)) * 10;
  const verifiedBonus   = this.verified_badge ? 10 : 0;
  this.reputation_score = Math.min(100, Math.round(
    ratingScore + jobsScore + completionScore + responseScore + verifiedBonus
  ));
};

module.exports = mongoose.model('WorkerProfile', workerProfileSchema);
