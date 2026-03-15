// models/Gig.js
const mongoose = require('mongoose');
const slugify  = require('slugify');

const packageSchema = new mongoose.Schema({
  tier:          { type: String, enum: ['basic','standard','premium'], required: true },
  name:          { type: String, default: '' },
  description:   { type: String, default: '' },
  price:         { type: Number, required: true, min: 1 },
  delivery_days: { type: Number, default: 1 },
  revisions:     { type: Number, default: 1 },
  features:      [{ type: String }],
}, { _id: false });

const gigSchema = new mongoose.Schema({
  worker:       { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
  title:        { type: String, required: true, trim: true, maxlength: 120 },
  slug:         { type: String, unique: true, index: true },
  category:     { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  description:  { type: String, required: true },
  tags:         [{ type: String, trim: true }],
  thumbnail_url:{ type: String, default: null },
  gallery_urls: [{ type: String }],
  packages:     { type: [packageSchema], default: [] },
  requirements: { type: String, default: '' },
  faq:          [{ question: String, answer: String }],
  is_active:    { type: Boolean, default: true },
  is_promoted:  { type: Boolean, default: false },
  promoted_until:{ type: Date, default: null },
  is_paused:    { type: Boolean, default: false },
  views:        { type: Number, default: 0 },
  impressions:  { type: Number, default: 0 },
  orders_count: { type: Number, default: 0 },
  avg_rating:   { type: Number, default: 0, min: 0, max: 5 },
  total_reviews:{ type: Number, default: 0 },
  ai_generated: { type: Boolean, default: false },
}, { timestamps: true });

gigSchema.index({ worker: 1, is_active: 1 });
gigSchema.index({ category: 1, is_active: 1, avg_rating: -1 });
gigSchema.index({ title: 'text', description: 'text', tags: 'text' });
gigSchema.index({ is_promoted: 1, is_active: 1 });

gigSchema.pre('save', function(next) {
  if (this.isModified('title') || this.isNew) {
    const base = slugify(this.title, { lower: true, strict: true });
    this.slug = `${base}-${Math.random().toString(36).slice(2,8)}`;
  }
  next();
});

const Gig = mongoose.model('Gig', gigSchema);

// ─────────────────────────────────────────────────────────────────
// InstantJob.js — Uber-style urgent job requests
const instantJobSchema = new mongoose.Schema({
  client:   { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true },
  title:    { type: String, required: true },
  description:{ type: String, default: '' },
  images:   [{ type: String }],
  location: {
    type:        { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
    address:     { type: String, default: '' },
    city:        { type: String, default: '' },
  },
  budget_min:  { type: Number, default: 0 },
  budget_max:  { type: Number, default: 0 },
  urgency:     { type: String, enum: ['now','today','this_week'], default: 'today' },
  status:      { type: String, enum: ['open','assigned','in_progress','completed','expired','cancelled'], default: 'open' },
  assigned_worker: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', default: null },
  booking:         { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  responses: [{
    worker:    { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile' },
    message:   { type: String, default: '' },
    price:     { type: Number },
    eta_mins:  { type: Number },
    created_at:{ type: Date, default: Date.now },
  }],
  notified_workers: [{ type: mongoose.Schema.Types.ObjectId }],
  expires_at: { type: Date, required: true },
  views:      { type: Number, default: 0 },
}, { timestamps: true });

instantJobSchema.index({ location: '2dsphere' });
instantJobSchema.index({ status: 1, category: 1 });
instantJobSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 }); // TTL index

const InstantJob = mongoose.model('InstantJob', instantJobSchema);

// ─────────────────────────────────────────────────────────────────
// Portfolio.js — Before/after project gallery
const portfolioSchema = new mongoose.Schema({
  worker:      { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
  gig:         { type: mongoose.Schema.Types.ObjectId, ref: 'Gig', default: null },
  booking:     { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  title:       { type: String, required: true },
  description: { type: String, default: '' },
  category:    { type: mongoose.Schema.Types.ObjectId, ref: 'Category' },
  before_url:  { type: String, default: null },
  after_url:   { type: String, required: true },
  extra_urls:  [{ type: String }],
  tags:        [{ type: String }],
  likes:       { type: Number, default: 0 },
  is_featured: { type: Boolean, default: false },
  is_visible:  { type: Boolean, default: true },
}, { timestamps: true });

portfolioSchema.index({ worker: 1, is_visible: 1 });
const Portfolio = mongoose.model('Portfolio', portfolioSchema);

// ─────────────────────────────────────────────────────────────────
// Availability.js — Worker calendar
const availabilitySchema = new mongoose.Schema({
  worker:   { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true, unique: true },
  timezone: { type: String, default: 'UTC' },
  weekly_schedule: [{
    day:      { type: Number, min: 0, max: 6 },
    slots:    [{ start: String, end: String }],
    is_active:{ type: Boolean, default: true },
  }],
  blocked_dates: [{
    date:     Date,
    reason:   { type: String, default: '' },
    all_day:  { type: Boolean, default: true },
  }],
  max_concurrent_jobs:  { type: Number, default: 2 },
  advance_booking_days: { type: Number, default: 30 },
  min_notice_hours:     { type: Number, default: 2 },
}, { timestamps: true });

const Availability = mongoose.model('Availability', availabilitySchema);

// ─────────────────────────────────────────────────────────────────
// Subscription.js — Worker plans
const subscriptionSchema = new mongoose.Schema({
  worker:         { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true, unique: true },
  plan:           { type: String, enum: ['free','pro','elite'], default: 'free' },
  status:         { type: String, enum: ['active','cancelled','past_due','trialing'], default: 'active' },
  stripe_sub_id:  { type: String, default: null },
  stripe_cus_id:  { type: String, default: null },
  current_period_start: { type: Date, default: null },
  current_period_end:   { type: Date, default: null },
  cancel_at_period_end: { type: Boolean, default: false },
  features: {
    max_gigs:           { type: Number, default: 3 },
    promoted_slots:     { type: Number, default: 0 },
    analytics_days:     { type: Number, default: 7 },
    priority_support:   { type: Boolean, default: false },
    instant_job_access: { type: Boolean, default: false },
    video_consult:      { type: Boolean, default: false },
    custom_url:         { type: Boolean, default: false },
    platform_fee_pct:   { type: Number, default: 8 },
  },
  billing_history: [{
    amount:      Number,
    currency:    { type: String, default: 'usd' },
    date:        Date,
    invoice_url: String,
    status:      String,
  }],
}, { timestamps: true });

subscriptionSchema.index({ worker: 1 });
subscriptionSchema.index({ plan: 1, status: 1 });
const Subscription = mongoose.model('Subscription', subscriptionSchema);

// ─────────────────────────────────────────────────────────────────
// Referral.js — Referral tracking
const referralSchema = new mongoose.Schema({
  referrer:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  referred:        { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  code:            { type: String, required: true, unique: true, uppercase: true },
  status:          { type: String, enum: ['pending','registered','completed','rewarded'], default: 'pending' },
  reward_type:     { type: String, enum: ['credit','cash'], default: 'credit' },
  reward_amount:   { type: Number, default: 10 },
  referrer_reward: { type: Number, default: 10 },
  credited_at:     { type: Date, default: null },
  trigger_booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  channel:         { type: String, enum: ['link','email','sms','social'], default: 'link' },
}, { timestamps: true });

referralSchema.index({ referrer: 1 });
referralSchema.index({ code: 1 }, { unique: true });
const Referral = mongoose.model('Referral', referralSchema);

// ─────────────────────────────────────────────────────────────────
// AnalyticsEvent.js — Event tracking
const analyticsSchema = new mongoose.Schema({
  entity_type: { type: String, enum: ['gig','profile','category','platform'], required: true },
  entity_id:   { type: mongoose.Schema.Types.ObjectId, required: true },
  worker:      { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', default: null },
  event:       { type: String, enum: ['view','impression','click','booking','message','save'], required: true },
  source:      { type: String, enum: ['search','home','category','direct','referral','map','instant'], default: 'direct' },
  viewer:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  device:      { type: String, enum: ['mobile','desktop','tablet'], default: 'desktop' },
  country:     { type: String, default: '' },
  city:        { type: String, default: '' },
  date_key:    { type: String, required: true },
}, { timestamps: true });

analyticsSchema.index({ entity_id: 1, event: 1, date_key: 1 });
analyticsSchema.index({ worker: 1, date_key: 1 });
analyticsSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 }); // 90 days TTL
const AnalyticsEvent = mongoose.model('AnalyticsEvent', analyticsSchema);

// ─────────────────────────────────────────────────────────────────
// VideoSession.js — WebRTC consultation rooms
const videoSessionSchema = new mongoose.Schema({
  booking:     { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  client:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  worker:      { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
  room_id:     { type: String, required: true, unique: true },
  status:      { type: String, enum: ['scheduled','active','ended','cancelled'], default: 'scheduled' },
  scheduled_at:{ type: Date, required: true },
  started_at:  { type: Date, default: null },
  ended_at:    { type: Date, default: null },
  duration_secs:{ type: Number, default: 0 },
  price:       { type: Number, default: 0 },
  is_paid:     { type: Boolean, default: false },
  client_joined: { type: Boolean, default: false },
  worker_joined: { type: Boolean, default: false },
  recording_url: { type: String, default: null },
  notes:         { type: String, default: '' },
}, { timestamps: true });

const VideoSession = mongoose.model('VideoSession', videoSessionSchema);

// ─────────────────────────────────────────────────────────────────
// Favorite.js — Saved workers
const favoriteSchema = new mongoose.Schema({
  client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  worker: { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
}, { timestamps: true });

favoriteSchema.index({ client: 1, worker: 1 }, { unique: true });
favoriteSchema.index({ client: 1 });
const Favorite = mongoose.model('Favorite', favoriteSchema);

// ─────────────────────────────────────────────────────────────────
// Promotion.js — Paid gig boosts
const promotionSchema = new mongoose.Schema({
  gig:          { type: mongoose.Schema.Types.ObjectId, ref: 'Gig', required: true },
  worker:       { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
  type:         { type: String, enum: ['featured_home','category_top','search_boost'], required: true },
  budget_daily: { type: Number, required: true },
  spent_total:  { type: Number, default: 0 },
  impressions:  { type: Number, default: 0 },
  clicks:       { type: Number, default: 0 },
  conversions:  { type: Number, default: 0 },
  start_date:   { type: Date, required: true },
  end_date:     { type: Date, required: true },
  status:       { type: String, enum: ['active','paused','completed','cancelled'], default: 'active' },
  stripe_payment_id: { type: String, default: null },
}, { timestamps: true });

promotionSchema.index({ gig: 1, status: 1 });
promotionSchema.index({ type: 1, status: 1, end_date: 1 });
const Promotion = mongoose.model('Promotion', promotionSchema);

// ─────────────────────────────────────────────────────────────────
// Credit.js — Platform credits (from referrals, promotions)
const creditSchema = new mongoose.Schema({
  user:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  amount:       { type: Number, required: true },
  type:         { type: String, enum: ['earned','spent','expired','refunded'], required: true },
  source:       { type: String, enum: ['referral','promotion','refund','admin_grant'], required: true },
  description:  { type: String, default: '' },
  expires_at:   { type: Date, default: null },
  reference_id: { type: mongoose.Schema.Types.ObjectId, default: null },
}, { timestamps: true });

creditSchema.index({ user: 1, type: 1 });
const Credit = mongoose.model('Credit', creditSchema);

module.exports = {
  Gig, InstantJob, Portfolio, Availability,
  Subscription, Referral, AnalyticsEvent,
  VideoSession, Favorite, Promotion, Credit,
};
