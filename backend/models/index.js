// models/Category.js
const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name:          { type: String, required: true, unique: true },
  slug:          { type: String, required: true, unique: true },
  emoji:         { type: String, default: '🔧' },
  description:   { type: String, default: '' },
  parent:        { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
  is_active:     { type: Boolean, default: true },
  display_order: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Category', categorySchema);

// ─────────────────────────────────────────────────────────────────
// models/Booking.js
const bookingSchema = new mongoose.Schema({
  client:  { type: mongoose.Schema.Types.ObjectId, ref: 'User',          required: true },
  worker:  { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
  category:{ type: mongoose.Schema.Types.ObjectId, ref: 'Category',      required: true },

  status: {
    type: String,
    enum: ['pending','accepted','in_progress','completed','confirmed',
           'cancelled_client','cancelled_worker','disputed'],
    default: 'pending',
  },

  description:   { type: String, required: true },
  client_images: [{ type: String }],
  address:       { type: String, default: '' },

  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] },
  },

  scheduled_at:     { type: Date, required: true },
  estimated_hours:  { type: Number, default: 1 },
  actual_hours:     { type: Number, default: null },

  quoted_price:     { type: Number, required: true },
  final_price:      { type: Number, default: null },
  platform_fee_pct: { type: Number, default: 8 },
  platform_fee_amt: { type: Number, default: 0 },
  worker_earnings:  { type: Number, default: 0 },

  cancellation_reason: { type: String, default: null },
  ai_price_estimate:   { type: Object, default: null },

  follow_up_of:  { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', default: null },
  warranty_until:{ type: Date, default: null },

  started_at:   { type: Date, default: null },
  completed_at: { type: Date, default: null },
  confirmed_at: { type: Date, default: null },
}, { timestamps: true });

bookingSchema.index({ client: 1 });
bookingSchema.index({ worker: 1 });
bookingSchema.index({ status: 1 });
bookingSchema.index({ scheduled_at: 1 });

// Auto-calculate fee on save
bookingSchema.pre('save', function (next) {
  if (this.isModified('quoted_price') || this.isNew) {
    this.platform_fee_amt = parseFloat(((this.quoted_price * this.platform_fee_pct) / 100).toFixed(2));
    this.worker_earnings  = parseFloat((this.quoted_price - this.platform_fee_amt).toFixed(2));
  }
  next();
});

const Booking = mongoose.model('Booking', bookingSchema);

// ─────────────────────────────────────────────────────────────────
// models/Payment.js
const paymentSchema = new mongoose.Schema({
  booking:       { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
  payer:         { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  payee:         { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },

  amount:       { type: Number, required: true },
  platform_fee: { type: Number, required: true },
  worker_net:   { type: Number, required: true },
  currency:     { type: String, default: 'USD' },

  method: {
    type: String,
    enum: ['stripe','paypal','card','jazzcash','easypaisa','bank_transfer'],
    required: true,
  },

  gateway_txn_id: { type: String, default: null },

  status: {
    type: String,
    enum: ['pending','authorized','captured','in_escrow','released','refunded','failed','disputed'],
    default: 'pending',
  },

  escrow_status: {
    type: String,
    enum: ['holding','released','refunded'],
    default: 'holding',
  },

  receipt_url:  { type: String, default: null },
  refund_reason:{ type: String, default: null },
  metadata:     { type: Object, default: {} },

  authorized_at:  { type: Date, default: null },
  captured_at:    { type: Date, default: null },
  escrow_held_at: { type: Date, default: null },
  released_at:    { type: Date, default: null },
  refunded_at:    { type: Date, default: null },
}, { timestamps: true });

const Payment = mongoose.model('Payment', paymentSchema);

// ─────────────────────────────────────────────────────────────────
// models/Review.js
const reviewSchema = new mongoose.Schema({
  booking:       { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true },
  reviewer:      { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  reviewee:      { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  reviewer_role: { type: String, enum: ['client','worker'], required: true },

  rating:        { type: Number, required: true, min: 1, max: 5 },
  comment:       { type: String, default: '' },

  // Sub-ratings
  punctuality:   { type: Number, min: 1, max: 5, default: null },
  quality:       { type: Number, min: 1, max: 5, default: null },
  communication: { type: Number, min: 1, max: 5, default: null },
  value:         { type: Number, min: 1, max: 5, default: null },

  // Moderation
  ai_moderated:  { type: Boolean, default: false },
  ai_flag:       { type: String, enum: ['ok','spam','offensive','fake','too_short'], default: 'ok' },
  is_visible:    { type: Boolean, default: true },

  worker_reply:      { type: String, default: null },
  worker_replied_at: { type: Date, default: null },
}, { timestamps: true });

reviewSchema.index({ reviewee: 1 });

// After a review is saved, update worker avg_rating
reviewSchema.post('save', async function () {
  try {
    const WorkerProfile = require('./WorkerProfile');
    const Review = this.constructor;
    const stats = await Review.aggregate([
      { $match: { reviewee: this.reviewee, is_visible: true } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    if (stats.length > 0) {
      const worker = await WorkerProfile.findOne({ user: this.reviewee });
      if (worker) {
        worker.avg_rating    = parseFloat(stats[0].avg.toFixed(2));
        worker.total_reviews = stats[0].count;
        worker.computeReputation();
        await worker.save();
      }
    }
  } catch (_) {}
});

const Review = mongoose.model('Review', reviewSchema);

// ─────────────────────────────────────────────────────────────────
// models/Message.js
const messageSchema = new mongoose.Schema({
  booking:    { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  sender:     { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  receiver:   { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  content:    { type: String, default: '' },
  msg_type:   { type: String, enum: ['text','image','video','file','system'], default: 'text' },
  media_url:  { type: String, default: null },
  is_read:    { type: Boolean, default: false },
  read_at:    { type: Date, default: null },
  is_deleted: { type: Boolean, default: false },
}, { timestamps: true });

messageSchema.index({ booking: 1, createdAt: 1 });

const Message = mongoose.model('Message', messageSchema);

// ─────────────────────────────────────────────────────────────────
// models/Notification.js
const notificationSchema = new mongoose.Schema({
  user:    { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type:    { type: String, required: true },
  title:   { type: String, required: true },
  body:    { type: String, default: '' },
  data:    { type: Object, default: {} },
  channel: { type: String, enum: ['push','email','sms','in_app'], default: 'in_app' },
  is_read: { type: Boolean, default: false },
  read_at: { type: Date, default: null },
}, { timestamps: true });

notificationSchema.index({ user: 1, is_read: 1 });

const Notification = mongoose.model('Notification', notificationSchema);

// ─────────────────────────────────────────────────────────────────
// models/Withdrawal.js
const withdrawalSchema = new mongoose.Schema({
  worker:          { type: mongoose.Schema.Types.ObjectId, ref: 'WorkerProfile', required: true },
  amount:          { type: Number, required: true },
  currency:        { type: String, default: 'USD' },
  method:          { type: String, required: true },
  account_details: { type: Object, default: {} },
  status:          { type: String, enum: ['pending','processing','completed','failed'], default: 'pending' },
  gateway_ref:     { type: String, default: null },
  processed_at:    { type: Date, default: null },
}, { timestamps: true });

const Withdrawal = mongoose.model('Withdrawal', withdrawalSchema);

// ─────────────────────────────────────────────────────────────────
// models/Dispute.js
const disputeSchema = new mongoose.Schema({
  booking:         { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
  raised_by:       { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
  reason:          { type: String, required: true },
  description:     { type: String, default: '' },
  evidence_urls:   [{ type: String }],
  status:          {
    type: String,
    enum: ['open','under_review','resolved_client','resolved_worker','escalated'],
    default: 'open',
  },
  resolution_note: { type: String, default: null },
  resolved_by:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolved_at:     { type: Date, default: null },
}, { timestamps: true });

const Dispute = mongoose.model('Dispute', disputeSchema);

module.exports = { Booking, Payment, Review, Message, Notification, Withdrawal, Dispute };
