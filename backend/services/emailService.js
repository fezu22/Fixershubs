// services/emailService.js
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST   || 'smtp.gmail.com',
  port:   parseInt(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const FROM = `FixerHub <${process.env.EMAIL_FROM || process.env.SMTP_USER}>`;

// ── Base HTML template ────────────────────────────────────────────
const baseTemplate = (content) => `
<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
  body { font-family: Inter, Arial, sans-serif; background: #F5F7FF; margin: 0; padding: 20px; }
  .card { background: #fff; max-width: 560px; margin: 0 auto; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 20px rgba(10,15,30,0.08); }
  .header { background: linear-gradient(135deg,#1e1b4b,#312e81); padding: 28px 32px; }
  .logo { color: #fff; font-size: 22px; font-weight: 800; letter-spacing: -0.5px; }
  .logo span { color: #818CF8; }
  .body { padding: 28px 32px; color: #0A0F1E; }
  .body h2 { font-size: 20px; font-weight: 700; margin: 0 0 12px; }
  .body p  { font-size: 14px; color: #3D4663; line-height: 1.6; margin: 0 0 12px; }
  .btn { display: inline-block; background: #4F46E5; color: #fff; padding: 12px 28px; border-radius: 10px; text-decoration: none; font-weight: 600; font-size: 14px; margin: 16px 0; }
  .info-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #E2E6F3; font-size: 13px; }
  .info-row span:first-child { color: #8891B0; }
  .info-row span:last-child  { font-weight: 600; }
  .escrow { background: #ECFDF5; border: 1px solid #6EE7B7; border-radius: 10px; padding: 14px; margin: 16px 0; font-size: 13px; color: #065F46; }
  .footer { background: #F5F7FF; padding: 16px 32px; font-size: 12px; color: #8891B0; text-align: center; }
</style></head>
<body><div class="card">
  <div class="header"><div class="logo">Fixer<span>Hub</span></div></div>
  <div class="body">${content}</div>
  <div class="footer">© ${new Date().getFullYear()} FixerHub · <a href="${process.env.CLIENT_URL}" style="color:#4F46E5;">fixerhub.com</a></div>
</div></body></html>`;

const send = async (to, subject, html) => {
  try {
    await transporter.sendMail({ from: FROM, to, subject, html });
    return true;
  } catch (e) {
    console.warn('Email send failed:', e.message);
    return false;
  }
};

// ── Email templates ───────────────────────────────────────────────
const emails = {
  welcome: (user) => ({
    subject: `Welcome to FixerHub, ${user.full_name?.split(' ')[0]}! 🎉`,
    html: baseTemplate(`
      <h2>Welcome aboard! 🎉</h2>
      <p>Hi ${user.full_name?.split(' ')[0]}, your account is ready. ${user.role === 'worker' ? 'Start creating your gigs and getting orders.' : 'Start browsing verified skill providers near you.'}</p>
      <a href="${process.env.CLIENT_URL}/${user.role === 'worker' ? 'dashboard' : 'workers'}" class="btn">${user.role === 'worker' ? 'Set Up Your Profile' : 'Browse Services'}</a>
      <p>FixerHub connects you with verified, ID-checked ${user.role === 'worker' ? 'clients' : 'workers'}. Payments are held in escrow until jobs are done.</p>
    `),
  }),

  bookingCreated: (client, worker, booking) => ({
    subject: `Your booking is confirmed — ${booking.category_name}`,
    html: baseTemplate(`
      <h2>Booking Created ✅</h2>
      <p>Hi ${client.full_name?.split(' ')[0]}, your booking with <strong>${worker.full_name}</strong> has been created.</p>
      <div class="info-row"><span>Service</span><span>${booking.category_name}</span></div>
      <div class="info-row"><span>Provider</span><span>${worker.full_name}</span></div>
      <div class="info-row"><span>Scheduled</span><span>${new Date(booking.scheduled_at).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}</span></div>
      <div class="info-row"><span>Amount</span><span>$${booking.quoted_price}</span></div>
      <div class="escrow">🔒 Your payment of <strong>$${booking.quoted_price}</strong> is held in escrow and will only be released once you confirm job completion.</div>
      <a href="${process.env.CLIENT_URL}/bookings/${booking._id}" class="btn">View Booking</a>
    `),
  }),

  idVerified: (user) => ({
    subject: '✅ Identity Verified — FixerHub',
    html: baseTemplate(`
      <h2>Identity Verified! ✅</h2>
      <p>Hi ${user.full_name?.split(' ')[0]}, your identity has been verified. You now have the verified badge on your profile, which increases trust and booking rates.</p>
      <a href="${process.env.CLIENT_URL}/${user.role === 'worker' ? 'dashboard' : 'my-dashboard'}" class="btn">Go to Dashboard</a>
    `),
  }),

  subscriptionUpgraded: (user, plan) => ({
    subject: `🚀 You're now on the ${plan} plan — FixerHub`,
    html: baseTemplate(`
      <h2>You're now ${plan === 'pro' ? 'a Pro' : 'an Elite'} Member! 🚀</h2>
      <p>Hi ${user.full_name?.split(' ')[0]}, your ${plan} subscription is now active. Enjoy all the benefits:</p>
      ${plan === 'pro' ? `
        <div class="info-row"><span>Active gigs</span><span>Up to 15</span></div>
        <div class="info-row"><span>Platform fee</span><span>7% (reduced)</span></div>
        <div class="info-row"><span>Analytics</span><span>90 days history</span></div>
        <div class="info-row"><span>Instant jobs</span><span>✓ Included</span></div>
      ` : `
        <div class="info-row"><span>Active gigs</span><span>Unlimited</span></div>
        <div class="info-row"><span>Platform fee</span><span>6% (best rate)</span></div>
        <div class="info-row"><span>Analytics</span><span>Full 1-year history</span></div>
        <div class="info-row"><span>Video consults</span><span>✓ Unlimited</span></div>
        <div class="info-row"><span>Priority support</span><span>✓ Dedicated manager</span></div>
      `}
      <a href="${process.env.CLIENT_URL}/dashboard" class="btn">Go to Dashboard</a>
    `),
  }),

  paymentReleased: (worker, amount, bookingId) => ({
    subject: `💰 $${amount} released to your balance`,
    html: baseTemplate(`
      <h2>Payment Released! 💰</h2>
      <p>Hi ${worker.full_name?.split(' ')[0]}, great news — your earnings have been released.</p>
      <div class="info-row"><span>Amount released</span><span>$${amount}</span></div>
      <div class="info-row"><span>Booking</span><span>#${String(bookingId).slice(0,8).toUpperCase()}</span></div>
      <p>Funds are available in your balance. Request a withdrawal anytime.</p>
      <a href="${process.env.CLIENT_URL}/earnings" class="btn">View Earnings</a>
    `),
  }),

  referralReward: (user, amount) => ({
    subject: `🎁 You earned $${amount} in referral credits!`,
    html: baseTemplate(`
      <h2>Referral Reward! 🎁</h2>
      <p>Hi ${user.full_name?.split(' ')[0]}, someone you referred just completed their first booking — you've earned $${amount} in platform credits!</p>
      <a href="${process.env.CLIENT_URL}/referrals" class="btn">View Referral Dashboard</a>
    `),
  }),
};

const sendWelcome           = (user)               => send(user.email,   emails.welcome(user).subject,              emails.welcome(user).html);
const sendBookingCreated    = (client, worker, b)   => send(client.email, emails.bookingCreated(client,worker,b).subject, emails.bookingCreated(client,worker,b).html);
const sendIdVerified        = (user)               => send(user.email,   emails.idVerified(user).subject,           emails.idVerified(user).html);
const sendSubscriptionUpgrade=(user, plan)         => send(user.email,   emails.subscriptionUpgraded(user,plan).subject, emails.subscriptionUpgraded(user,plan).html);
const sendPaymentReleased   = (worker, amt, id)     => send(worker.email, emails.paymentReleased(worker,amt,id).subject, emails.paymentReleased(worker,amt,id).html);
const sendReferralReward    = (user, amt)           => send(user.email,   emails.referralReward(user,amt).subject,   emails.referralReward(user,amt).html);

module.exports = {
  sendWelcome, sendBookingCreated, sendIdVerified,
  sendSubscriptionUpgrade, sendPaymentReleased, sendReferralReward,
};
