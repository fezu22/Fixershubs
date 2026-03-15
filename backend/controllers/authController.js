// controllers/authController.js
const jwt     = require('jsonwebtoken');
const crypto  = require('crypto');
const admin   = require('firebase-admin');
const User    = require('../models/User');
const { signAccess, signRefresh } = require('../middleware/auth');

// Store refresh tokens in memory (use Redis in production)
const refreshTokens = new Map();

const issueTokens = (user) => {
  const payload      = { id: user._id, role: user.role };
  const accessToken  = signAccess(payload);
  const refreshToken = signRefresh(payload);
  const hash         = crypto.createHash('sha256').update(refreshToken).digest('hex');
  refreshTokens.set(hash, { userId: user._id.toString(), expiresAt: Date.now() + 7 * 86400000 });
  return { accessToken, refreshToken };
};

// POST /api/auth/register
// Legacy email/password registration is disabled.
// All sign-ups should go through Firebase Auth on the client.
exports.register = async (req, res) => {
  return res.status(410).json({
    success: false,
    message: 'Email/password registration is disabled. Please sign up using Firebase authentication.',
  });
};

// POST /api/auth/login
// Legacy email/password login is disabled in favor of Firebase-based login.
exports.login = async (req, res) => {
  return res.status(410).json({
    success: false,
    message: 'Email/password login is disabled. Please log in using Firebase authentication.',
  });
};

// POST /api/auth/refresh
exports.refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ success: false, message: 'Refresh token required' });

    let decoded;
    try { decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET); }
    catch { return res.status(401).json({ success: false, message: 'Invalid refresh token' }); }

    const hash  = crypto.createHash('sha256').update(refreshToken).digest('hex');
    const entry = refreshTokens.get(hash);
    if (!entry || entry.expiresAt < Date.now()) {
      refreshTokens.delete(hash);
      return res.status(401).json({ success: false, message: 'Token expired or revoked' });
    }

    refreshTokens.delete(hash);
    const user   = await User.findById(decoded.id);
    if (!user) return res.status(401).json({ success: false, message: 'User not found' });

    const tokens = issueTokens(user);
    res.json({ success: true, data: tokens });
  } catch (err) { next(err); }
};

// POST /api/auth/logout
exports.logout = async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    const hash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    refreshTokens.delete(hash);
  }
  res.json({ success: true, message: 'Logged out' });
};

// GET /api/auth/me
exports.getMe = (req, res) =>
  res.json({ success: true, data: req.user.toSafeObject?.() ?? req.user });

// PATCH /api/auth/change-password
exports.changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;
    const user = await User.findById(req.user._id);
    const ok   = await user.comparePassword(current_password);
    if (!ok) return res.status(400).json({ success: false, message: 'Current password incorrect' });

    user.password_hash = new_password;
    await user.save();

    // Revoke all refresh tokens for this user
    for (const [k, v] of refreshTokens) {
      if (v.userId === user._id.toString()) refreshTokens.delete(k);
    }

    res.json({ success: true, message: 'Password updated. Please log in again.' });
  } catch (err) { next(err); }
};

// POST /api/auth/firebase
// Body: { idToken: string }
exports.loginWithFirebase = async (req, res, next) => {
  try {
    const { idToken } = req.body || {};
    if (!idToken) {
      return res.status(400).json({ success: false, message: 'idToken is required' });
    }

    let decoded;
    try {
      decoded = await admin.auth().verifyIdToken(idToken);
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid or expired Firebase token' });
    }

    const firebaseUid    = decoded.uid;
    const email          = decoded.email || null;
    const emailVerified  = !!decoded.email_verified;
    const fullName       = decoded.name || (email ? email.split('@')[0] : 'User');
    const avatarUrl      = decoded.picture || null;

    if (!firebaseUid) {
      return res.status(400).json({ success: false, message: 'Firebase token missing uid' });
    }

    let user = await User.findOne({ firebase_uid: firebaseUid });

    if (!user && email) {
      // Link by email if an existing account already uses this email
      user = await User.findOne({ email });
    }

    if (user) {
      // Link firebase_uid if not already linked
      if (!user.firebase_uid) {
        user.firebase_uid = firebaseUid;
      }
      if (emailVerified && !user.is_email_verified) {
        user.is_email_verified = true;
      }
      if (!user.avatar_url && avatarUrl) {
        user.avatar_url = avatarUrl;
      }
    } else {
      // Create a new user from Firebase profile
      user = new User({
        full_name:        fullName,
        email,
        password_hash:    null,
        role:             'client',
        avatar_url:       avatarUrl,
        country:          null,
        city:             null,
        firebase_uid:     firebaseUid,
        is_email_verified: emailVerified,
      });
    }

    if (user.is_banned) {
      return res.status(403).json({ success: false, message: 'Account suspended' });
    }
    if (!user.is_active) {
      return res.status(403).json({ success: false, message: 'Account inactive' });
    }

    user.last_login_at = new Date();
    await user.save();

    const tokens = issueTokens(user);
    res.json({ success: true, data: { user: user.toSafeObject(), ...tokens } });
  } catch (err) {
    next(err);
  }
};
