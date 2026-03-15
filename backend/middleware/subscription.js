// middleware/subscription.js
const { Subscription } = require('../models/new_models');

const PLAN_FEATURES = {
  free:  { max_gigs:3,  promoted_slots:0, analytics_days:7,   instant_job:false, video:false, platform_fee:8  },
  pro:   { max_gigs:15, promoted_slots:1, analytics_days:90,  instant_job:true,  video:true,  platform_fee:7  },
  elite: { max_gigs:999,promoted_slots:3, analytics_days:365, instant_job:true,  video:true,  platform_fee:6  },
};

// ── Load subscription and attach to req ──────────────────────────
const loadSubscription = async (req, res, next) => {
  try {
    if (!req.user) return next();
    let sub = await Subscription.findOne({ worker: req.user._id }).lean();
    if (!sub) {
      sub = { plan:'free', status:'active', features: PLAN_FEATURES.free };
    }
    req.subscription = sub;
    req.plan = sub.plan;
    req.planFeatures = PLAN_FEATURES[sub.plan] || PLAN_FEATURES.free;
    next();
  } catch { next(); }
};

// ── Require a minimum plan ────────────────────────────────────────
const requirePlan = (...plans) => async (req, res, next) => {
  if (!req.subscription) {
    return res.status(403).json({ success:false, message:'Subscription check failed', upgrade_required:true });
  }
  const hierarchy = ['free','pro','elite'];
  const minLevel  = Math.min(...plans.map(p => hierarchy.indexOf(p)));
  const userLevel = hierarchy.indexOf(req.subscription?.plan || 'free');
  if (userLevel < minLevel) {
    return res.status(403).json({
      success:  false,
      message:  `This feature requires the ${plans[0]} plan or higher`,
      upgrade_required: true,
      required_plan:    plans[0],
      current_plan:     req.subscription?.plan || 'free',
    });
  }
  next();
};

// ── Check specific feature access ────────────────────────────────
const requireFeature = (feature) => async (req, res, next) => {
  const features = req.planFeatures || PLAN_FEATURES.free;
  if (!features[feature]) {
    const planNeeded = Object.keys(PLAN_FEATURES).find(p => PLAN_FEATURES[p][feature]);
    return res.status(403).json({
      success:  false,
      message:  `This feature is not available on your current plan`,
      upgrade_required: true,
      required_plan:    planNeeded || 'pro',
      current_plan:     req.plan || 'free',
    });
  }
  next();
};

module.exports = { loadSubscription, requirePlan, requireFeature, PLAN_FEATURES };
