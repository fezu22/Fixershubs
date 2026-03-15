// models/User.js
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const userSchema = new mongoose.Schema({
  full_name:          { type: String, required: true, trim: true },
  email:              { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone:              { type: String, sparse: true, default: null },
  password_hash:      { type: String, default: null },
  role:               { type: String, enum: ['client','worker','admin'], default: 'client' },
  avatar_url:         { type: String, default: null },
  country:            { type: String, default: null },
  city:               { type: String, default: null },
  timezone:           { type: String, default: 'UTC' },
  preferred_language: { type: String, default: 'en' },
  is_email_verified:  { type: Boolean, default: false },
  is_phone_verified:  { type: Boolean, default: false },
  is_id_verified:     { type: Boolean, default: false },
  two_fa_enabled:     { type: Boolean, default: false },
  is_active:          { type: Boolean, default: true },
  is_banned:          { type: Boolean, default: false },
  ban_reason:         { type: String, default: null },
  firebase_uid:       { type: String, default: null },
  last_login_at:      { type: Date, default: null },
}, { timestamps: true });

// ── Indexes ──────────────────────────────────────────────
userSchema.index({ email: 1 });
userSchema.index({ role: 1 });
userSchema.index({ country: 1, city: 1 });

// ── Hash password before save ────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('password_hash') || !this.password_hash) return next();
  if (!this.password_hash.startsWith('$2')) {
    this.password_hash = await bcrypt.hash(this.password_hash, parseInt(process.env.BCRYPT_ROUNDS) || 12);
  }
  next();
});

// ── Instance: compare password ───────────────────────────
userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password_hash);
};

// ── toJSON: remove sensitive fields ─────────────────────
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password_hash;
  delete obj.two_fa_secret;
  delete obj.__v;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
