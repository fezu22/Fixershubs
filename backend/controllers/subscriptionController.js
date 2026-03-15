// controllers/subscriptionController.js
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
const { Subscription } = require('../models/new_models');
const WorkerProfile    = require('../models/WorkerProfile');
const User             = require('../models/User');
const { PLAN_FEATURES } = require('../middleware/subscription');
const { sendSubscriptionUpgrade } = require('../services/emailService');

const PLANS = {
  free: {
    name:           'Free',
    price:          0,
    billing:        'forever',
    description:    'Get started with basic gigs',
    features:       PLAN_FEATURES.free,
    stripe_price:   null,
  },
  pro: {
    name:           'Pro',
    price:          19,
    billing:        '/month',
    description:    'For serious skill providers',
    features:       PLAN_FEATURES.pro,
    stripe_price:   process.env.STRIPE_PRO_PRICE_ID,
    highlight:      true,
  },
  elite: {
    name:           'Elite',
    price:          49,
    billing:        '/month',
    description:    'For platform-top providers',
    features:       PLAN_FEATURES.elite,
    stripe_price:   process.env.STRIPE_ELITE_PRICE_ID,
  },
};

// GET /api/subscriptions/plans
exports.getPlans = (req, res) => res.json({ success: true, data: PLANS });

// GET /api/subscriptions/mine
exports.getMine = async (req, res, next) => {
  try {
    const sub = await Subscription.findOne({ worker: req.user._id }).lean();
    if (!sub) return res.json({ success:true, data: { plan:'free', status:'active', features: PLAN_FEATURES.free } });
    res.json({ success:true, data: sub });
  } catch (err) { next(err); }
};

// POST /api/subscriptions/upgrade
exports.upgrade = async (req, res, next) => {
  try {
    const { plan, payment_method_id } = req.body;
    if (!['pro','elite'].includes(plan)) return res.status(400).json({ success:false, message:'Invalid plan' });

    const user    = await User.findById(req.user._id);
    const worker  = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker)  return res.status(404).json({ success:false, message:'Worker profile required' });

    let sub = await Subscription.findOne({ worker: worker._id });

    // Create or retrieve Stripe customer
    let stripeCustomerId = sub?.stripe_cus_id;
    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email:    user.email,
        name:     user.full_name,
        metadata: { user_id: user._id.toString(), worker_id: worker._id.toString() },
      });
      stripeCustomerId = customer.id;
    }

    // Attach payment method
    if (payment_method_id && payment_method_id !== 'pm_test') {
      await stripe.paymentMethods.attach(payment_method_id, { customer: stripeCustomerId });
      await stripe.customers.update(stripeCustomerId, { invoice_settings: { default_payment_method: payment_method_id } });
    }

    const priceId = PLANS[plan].stripe_price;
    let stripeSubscription;

    // If using real Stripe
    if (priceId && process.env.STRIPE_SECRET_KEY?.startsWith('sk_')) {
      stripeSubscription = await stripe.subscriptions.create({
        customer:    stripeCustomerId,
        items:       [{ price: priceId }],
        expand:      ['latest_invoice.payment_intent'],
        metadata:    { worker_id: worker._id.toString() },
      });
    }

    // Update local subscription
    const now = new Date();
    const end = new Date(now.getTime() + 30 * 86400000);

    const subData = {
      worker:               worker._id,
      plan,
      status:               'active',
      stripe_sub_id:        stripeSubscription?.id   || `sub_test_${Date.now()}`,
      stripe_cus_id:        stripeCustomerId,
      current_period_start: now,
      current_period_end:   end,
      features:             PLAN_FEATURES[plan],
    };

    if (sub) {
      Object.assign(sub, subData);
      await sub.save();
    } else {
      sub = await Subscription.create(subData);
    }

    await sendSubscriptionUpgrade(user, plan).catch(() => {});

    res.json({ success:true, data: sub, message: `Upgraded to ${PLANS[plan].name}!` });
  } catch (err) { next(err); }
};

// POST /api/subscriptions/cancel
exports.cancel = async (req, res, next) => {
  try {
    const sub = await Subscription.findOne({ worker: req.user._id });
    if (!sub || sub.plan === 'free') return res.status(400).json({ success:false, message:'No active subscription' });

    if (sub.stripe_sub_id && process.env.STRIPE_SECRET_KEY?.startsWith('sk_')) {
      await stripe.subscriptions.update(sub.stripe_sub_id, { cancel_at_period_end: true });
    }

    sub.cancel_at_period_end = true;
    await sub.save();

    res.json({ success:true, message:`Subscription will cancel at end of billing period (${sub.current_period_end?.toLocaleDateString()})` });
  } catch (err) { next(err); }
};

// POST /api/subscriptions/webhook
exports.webhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (e) {
    return res.status(400).json({ error: `Webhook signature error: ${e.message}` });
  }

  switch (event.type) {
    case 'customer.subscription.updated': {
      const stripeSub = event.data.object;
      const sub = await Subscription.findOne({ stripe_sub_id: stripeSub.id });
      if (sub) {
        sub.status = stripeSub.status;
        sub.current_period_start = new Date(stripeSub.current_period_start * 1000);
        sub.current_period_end   = new Date(stripeSub.current_period_end   * 1000);
        await sub.save();
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const stripeSub = event.data.object;
      const sub = await Subscription.findOne({ stripe_sub_id: stripeSub.id });
      if (sub) { sub.plan = 'free'; sub.status = 'cancelled'; sub.features = PLAN_FEATURES.free; await sub.save(); }
      break;
    }
    case 'invoice.payment_succeeded': {
      const invoice = event.data.object;
      const sub = await Subscription.findOne({ stripe_cus_id: invoice.customer });
      if (sub) {
        sub.billing_history.push({
          amount:      invoice.amount_paid / 100,
          date:        new Date(invoice.created * 1000),
          invoice_url: invoice.hosted_invoice_url,
          status:      'paid',
        });
        await sub.save();
      }
      break;
    }
  }
  res.sendStatus(200);
};

// GET /api/subscriptions/invoices
exports.getInvoices = async (req, res, next) => {
  try {
    const sub = await Subscription.findOne({ worker: req.user._id }).lean();
    if (!sub) return res.json({ success:true, data: [] });
    res.json({ success:true, data: sub.billing_history || [] });
  } catch (err) { next(err); }
};
