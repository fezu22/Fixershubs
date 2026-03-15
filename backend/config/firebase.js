// config/firebase.js
const admin = require('firebase-admin');

let initialized = false;

const initFirebase = () => {
  if (initialized) return;
  try {
    if (!process.env.FIREBASE_PROJECT_ID) {
      console.warn('⚠️  Firebase not configured — push notifications disabled');
      return;
    }
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId:    process.env.FIREBASE_PROJECT_ID,
        privateKey:   process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
        clientEmail:  process.env.FIREBASE_CLIENT_EMAIL,
      }),
    });
    initialized = true;
    console.log('✅ Firebase initialized');
  } catch (e) {
    console.warn('⚠️  Firebase init failed:', e.message);
  }
};

const sendPush = async ({ token, tokens, title, body, data = {}, imageUrl }) => {
  if (!initialized) return null;
  try {
    const message = {
      notification: { title, body, ...(imageUrl ? { imageUrl } : {}) },
      data: Object.fromEntries(Object.entries(data).map(([k,v]) => [k, String(v)])),
      android: { notification: { channelId: 'fixerhub_default', priority: 'high' } },
      apns:    { payload: { aps: { badge: 1, sound: 'default' } } },
    };

    if (tokens?.length) {
      const res = await admin.messaging().sendEachForMulticast({ ...message, tokens });
      return res;
    }
    if (token) {
      return await admin.messaging().send({ ...message, token });
    }
  } catch (e) {
    console.warn('Push notification failed:', e.message);
  }
  return null;
};

// ── Push notification templates ───────────────────────────────────
const PUSH = {
  newBooking: (clientName, category) => ({
    title: '📋 New Booking Request',
    body:  `${clientName} wants to book your ${category} service`,
  }),
  bookingAccepted: (workerName) => ({
    title: '✅ Booking Accepted!',
    body:  `${workerName} accepted your booking request`,
  }),
  jobStarted: (workerName) => ({
    title: '🚀 Your Job Has Started',
    body:  `${workerName} is on the way!`,
  }),
  paymentReleased: (amount) => ({
    title: '💰 Payment Released!',
    body:  `$${amount} has been released to your balance`,
  }),
  newMessage: (senderName, preview) => ({
    title: `💬 ${senderName}`,
    body:  preview?.slice(0, 80) || 'New message',
  }),
  instantJobNearby: (category, distance) => ({
    title: '⚡ Urgent Job Nearby!',
    body:  `${category} job ${distance}km away — respond now`,
  }),
  reviewReceived: (clientName, rating) => ({
    title: '⭐ New Review!',
    body:  `${clientName} gave you ${rating} stars`,
  }),
  subscriptionExpiring: (plan, days) => ({
    title: '⚠️ Subscription Expiring',
    body:  `Your ${plan} plan expires in ${days} days`,
  }),
  withdrawalProcessed: (amount) => ({
    title: '💸 Withdrawal Complete',
    body:  `$${amount} has been sent to your account`,
  }),
};

module.exports = { initFirebase, sendPush, PUSH };
