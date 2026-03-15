// db/seed.js — Seeds MongoDB with realistic sample data
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const { connectDB, disconnectDB } = require('../config/db');
const User          = require('../models/User');
const WorkerProfile = require('../models/WorkerProfile');
const { Booking, Payment, Review, Message, Notification } = require('../models/index');

// We need Category — get it from mongoose after models are loaded
const getCat = () => mongoose.model('Category');

const HASH = bcrypt.hashSync('Password123!', 10);

const CATEGORIES = [
  { name:'Plumbing',         slug:'plumbing',         emoji:'🔧', display_order:1  },
  { name:'Electrical',       slug:'electrical',       emoji:'⚡', display_order:2  },
  { name:'AC Repair',        slug:'ac-repair',        emoji:'❄️', display_order:3  },
  { name:'Home Maintenance', slug:'home-maintenance', emoji:'🏠', display_order:4  },
  { name:'Cleaning',         slug:'cleaning',         emoji:'🧹', display_order:5  },
  { name:'Painting',         slug:'painting',         emoji:'🎨', display_order:6  },
  { name:'Computer Repair',  slug:'computer-repair',  emoji:'💻', display_order:7  },
  { name:'Phone Repair',     slug:'phone-repair',     emoji:'📱', display_order:8  },
  { name:'Tutoring',         slug:'tutoring',         emoji:'📚', display_order:9  },
  { name:'Driving',          slug:'driving',          emoji:'🚗', display_order:10 },
  { name:'Fitness Training', slug:'fitness-training', emoji:'🏋️',display_order:11 },
  { name:'Babysitting',      slug:'babysitting',      emoji:'👶', display_order:12 },
];

const run = async () => {
  await connectDB();
  console.log('\n🌱 Seeding MongoDB...\n');

  // Clean
  await Promise.all([
    User.deleteMany({}),
    WorkerProfile.deleteMany({}),
    Booking.deleteMany({}),
    Payment.deleteMany({}),
    Review.deleteMany({}),
    Message.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  // We need to require Category after connection
  const Category = getCat();
  await Category.deleteMany({});

  // ── Categories ────────────────────────────────────────
  const cats = await Category.insertMany(CATEGORIES);
  const catMap = Object.fromEntries(cats.map(c => [c.slug, c._id]));
  console.log(`  ✅ ${cats.length} categories`);

  // ── Admin user ────────────────────────────────────────
  const admin = await User.create({
    full_name:'FixerHub Admin', email:'admin@fixerhub.com',
    phone:'+1000000000', password_hash: HASH,
    role:'admin', country:'United States', city:'New York',
    is_email_verified:true,
  });

  // ── Clients ───────────────────────────────────────────
  const clientData = [
    { full_name:'Sarah Johnson',   email:'sarah@example.com',    phone:'+13145551001', country:'United States',       city:'New York'     },
    { full_name:'Mohammed Al-Ali', email:'mohammed@example.com', phone:'+971501112233',country:'United Arab Emirates',city:'Dubai'        },
    { full_name:'Fatima Akhtar',   email:'fatima@example.com',   phone:'+923001234567',country:'Pakistan',            city:'Rawalpindi'   },
    { full_name:'James Wilson',    email:'james@example.com',    phone:'+447911111222',country:'United Kingdom',      city:'London'       },
  ];
  const clients = await User.insertMany(clientData.map(c => ({ ...c, password_hash: HASH, role:'client', is_email_verified:true })));
  console.log(`  ✅ ${clients.length} clients`);

  // ── Workers ───────────────────────────────────────────
  const workerData = [
    {
      user: { full_name:'Ahmad Karimi',   email:'ahmad@example.com',  phone:'+923335551001', country:'Pakistan', city:'Rawalpindi' },
      profile: { bio:'Licensed master electrician with 8+ years experience. Smart home specialist.',
                 experience_years:8, hourly_rate:38, avg_rating:4.98, jobs_completed:312,
                 reputation_score:96, availability_status:'available', verified_badge:true,
                 total_reviews:218, total_earnings:11856, city:'Rawalpindi', country:'Pakistan' },
      skills: ['electrical'],
    },
    {
      user: { full_name:'Sara Malik',    email:'sara@example.com',   phone:'+923336661002', country:'Pakistan', city:'Rawalpindi' },
      profile: { bio:'Certified master plumber. Specializing in leak detection and modern plumbing systems.',
                 experience_years:6, hourly_rate:32, avg_rating:4.95, jobs_completed:189,
                 reputation_score:91, availability_status:'available', verified_badge:true,
                 total_reviews:132, total_earnings:6048, city:'Rawalpindi', country:'Pakistan' },
      skills: ['plumbing'],
    },
    {
      user: { full_name:'Rajan Joshi',   email:'rajan@example.com',  phone:'+923007771003', country:'Pakistan', city:'Lahore' },
      profile: { bio:'10 years in HVAC and AC repair. Certified for all major brands.',
                 experience_years:10, hourly_rate:45, avg_rating:4.97, jobs_completed:278,
                 reputation_score:94, availability_status:'busy', verified_badge:true,
                 total_reviews:195, total_earnings:12510, city:'Lahore', country:'Pakistan' },
      skills: ['ac-repair'],
    },
    {
      user: { full_name:'Zara Ahmad',    email:'zara@example.com',   phone:'+923118881004', country:'Pakistan', city:'Islamabad' },
      profile: { bio:'O and A levels math and science tutor. 100% student pass rate.',
                 experience_years:5, hourly_rate:25, avg_rating:5.0, jobs_completed:94,
                 reputation_score:88, availability_status:'available', verified_badge:false,
                 total_reviews:66, total_earnings:2350, city:'Islamabad', country:'Pakistan' },
      skills: ['tutoring'],
    },
    {
      user: { full_name:'Muhammad Irfan', email:'irfan@example.com', phone:'+923009991005', country:'Pakistan', city:'Rawalpindi' },
      profile: { bio:'Computer repair specialist. Laptop, desktop, data recovery, software issues.',
                 experience_years:7, hourly_rate:30, avg_rating:4.92, jobs_completed:156,
                 reputation_score:87, availability_status:'available', verified_badge:true,
                 total_reviews:109, total_earnings:4680, city:'Rawalpindi', country:'Pakistan' },
      skills: ['computer-repair'],
    },
    {
      user: { full_name:'Nida Khan',    email:'nida@example.com',   phone:'+923001110006', country:'Pakistan', city:'Rawalpindi' },
      profile: { bio:'Certified fitness trainer specializing in weight loss and yoga.',
                 experience_years:4, hourly_rate:28, avg_rating:4.96, jobs_completed:82,
                 reputation_score:85, availability_status:'offline', verified_badge:false,
                 total_reviews:57, total_earnings:2296, city:'Rawalpindi', country:'Pakistan' },
      skills: ['fitness-training'],
    },
  ];

  const workers = [];
  for (const wd of workerData) {
    const u = await User.create({ ...wd.user, password_hash: HASH, role:'worker', is_email_verified:true, is_id_verified: wd.profile.verified_badge });
    const profile = await WorkerProfile.create({
      user: u._id,
      ...wd.profile,
      skills: wd.skills.map(s => ({ category: catMap[s], skill_name: s, is_primary: true })),
    });
    workers.push({ user: u, profile });
  }
  console.log(`  ✅ ${workers.length} workers`);

  // ── Bookings ──────────────────────────────────────────
  const bookingSeeds = [
    { c:0, w:0, cat:'electrical', status:'confirmed', desc:'Full panel upgrade and smart home wiring', price:285, hours:7, daysAgo:14 },
    { c:1, w:2, cat:'ac-repair',  status:'confirmed', desc:'AC service and gas refill for 2 units',   price:160, hours:3, daysAgo:7  },
    { c:2, w:1, cat:'plumbing',   status:'in_progress',desc:'Kitchen sink leak and bathroom repair',  price:95,  hours:3, daysAgo:0  },
    { c:2, w:3, cat:'tutoring',   status:'confirmed', desc:'A-level Physics and Mathematics sessions', price:100, hours:4, daysAgo:21 },
    { c:0, w:4, cat:'computer-repair',status:'pending',desc:'Laptop screen replacement and data backup',price:85, hours:2, daysAgo:-1 },
  ];

  const bookings = [];
  for (const bs of bookingSeeds) {
    const scheduledAt = new Date();
    scheduledAt.setDate(scheduledAt.getDate() - bs.daysAgo);

    const bk = await Booking.create({
      client:       clients[bs.c]._id,
      worker:       workers[bs.w].profile._id,
      category:     catMap[bs.cat],
      status:       bs.status,
      description:  bs.desc,
      scheduled_at: scheduledAt,
      estimated_hours: bs.hours,
      quoted_price: bs.price,
      address:      `${workers[bs.w].user.city} — Sample Address`,
      started_at:   bs.status !== 'pending' ? scheduledAt : null,
      completed_at: ['completed','confirmed'].includes(bs.status) ? new Date(scheduledAt.getTime() + bs.hours*3600000) : null,
      confirmed_at: bs.status === 'confirmed' ? new Date(scheduledAt.getTime() + bs.hours*3600000 + 3600000) : null,
    });

    // Payment for confirmed bookings
    if (bs.status === 'confirmed') {
      await Payment.create({
        booking:      bk._id,
        payer:        clients[bs.c]._id,
        payee:        workers[bs.w].profile._id,
        amount:       bs.price,
        platform_fee: parseFloat((bs.price * 0.08).toFixed(2)),
        worker_net:   parseFloat((bs.price * 0.92).toFixed(2)),
        method:       'stripe',
        status:       'released',
        escrow_status:'released',
        released_at:  new Date(),
      });
    }

    bookings.push(bk);
  }
  console.log(`  ✅ ${bookings.length} bookings`);

  // ── Reviews ───────────────────────────────────────────
  const reviewSeeds = [
    { bi:0, rating:5, comment:'Ahmad was exceptional. Arrived on time, clean work. Highly recommend!' },
    { bi:1, rating:5, comment:'Rajan fixed both AC units perfectly. Very professional.' },
    { bi:3, rating:5, comment:'Zara is a fantastic tutor. My son passed his A-levels because of her help.' },
  ];
  for (const rv of reviewSeeds) {
    const bk     = bookingSeeds[rv.bi];
    const booking = bookings[rv.bi];
    const workerUserId = workers[bk.w].user._id;
    await Review.create({
      booking:       booking._id,
      reviewer:      clients[bk.c]._id,
      reviewee:      workerUserId,
      reviewer_role: 'client',
      rating:        rv.rating,
      comment:       rv.comment,
      ai_moderated:  true,
      ai_flag:       'ok',
    });
  }
  console.log(`  ✅ ${reviewSeeds.length} reviews`);

  // ── Messages ──────────────────────────────────────────
  const chatBk = bookings[2]; // in_progress booking
  const msgs   = [
    { sender: clients[2]._id,           receiver: workers[1].user._id, content:'Hi, the kitchen sink has been leaking for 2 days.' },
    { sender: workers[1].user._id,      receiver: clients[2]._id,      content:'Hello! I can come today. Can you send a photo of the issue?' },
    { sender: clients[2]._id,           receiver: workers[1].user._id, content:'It appears to be the U-pipe under the sink.' },
    { sender: workers[1].user._id,      receiver: clients[2]._id,      content:'Got it. I have the parts. On my way in 30 minutes!' },
  ];
  for (const m of msgs) {
    await Message.create({ booking: chatBk._id, ...m, is_read: true });
  }
  console.log(`  ✅ ${msgs.length} messages`);

  console.log('\n🎉 Seed complete!\n');
  console.log('  Admin:  admin@fixerhub.com  /  Password123!');
  console.log('  Worker: ahmad@example.com   /  Password123!');
  console.log('  Client: sarah@example.com   /  Password123!\n');

  await disconnectDB();
};

run().catch(err => {
  console.error('❌ Seed failed:', err.message);
  process.exit(1);
});
