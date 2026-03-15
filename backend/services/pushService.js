// services/pushService.js
const { sendPush, PUSH } = require('../config/firebase');
const User = require('../models/User');

// ── Send push to a single user ────────────────────────────────────
const pushToUser = async (userId, { title, body, data = {} }) => {
  try {
    const user = await User.findById(userId).select('fcm_token').lean();
    if (!user?.fcm_token) return;
    return await sendPush({ token: user.fcm_token, title, body, data });
  } catch (e) {
    console.warn('Push to user failed:', e.message);
  }
};

// ── Send to multiple users ────────────────────────────────────────
const pushToUsers = async (userIds, payload) => {
  try {
    const users  = await User.find({ _id: { $in: userIds }, fcm_token: { $exists: true } }).select('fcm_token').lean();
    const tokens = users.map(u => u.fcm_token).filter(Boolean);
    if (!tokens.length) return;
    return await sendPush({ tokens, ...payload });
  } catch (e) {
    console.warn('Push to users failed:', e.message);
  }
};

// ── Convenience methods ───────────────────────────────────────────
const notifyNewBooking = (workerId, clientName, category) =>
  pushToUser(workerId, { ...PUSH.newBooking(clientName, category), data: { type: 'booking' } });

const notifyBookingAccepted = (clientId, workerName) =>
  pushToUser(clientId, { ...PUSH.bookingAccepted(workerName), data: { type: 'booking' } });

const notifyPaymentReleased = (workerId, amount) =>
  pushToUser(workerId, { ...PUSH.paymentReleased(amount), data: { type: 'payment' } });

const notifyNewMessage = (receiverId, senderName, preview) =>
  pushToUser(receiverId, { ...PUSH.newMessage(senderName, preview), data: { type: 'message' } });

const notifyInstantJobNearby = async (workerIds, category, distance) => {
  const users = await User.find({
    _id: { $in: workerIds },
    fcm_token: { $exists: true },
  }).select('fcm_token').lean();
  const tokens = users.map(u => u.fcm_token).filter(Boolean);
  if (tokens.length) {
    await sendPush({ tokens, ...PUSH.instantJobNearby(category, distance), data: { type: 'instant_job' } });
  }
};

const notifySubscriptionExpiring = (workerId, plan, days) =>
  pushToUser(workerId, { ...PUSH.subscriptionExpiring(plan, days), data: { type: 'subscription' } });

module.exports = {
  pushToUser, pushToUsers,
  notifyNewBooking, notifyBookingAccepted, notifyPaymentReleased,
  notifyNewMessage, notifyInstantJobNearby, notifySubscriptionExpiring,
};
