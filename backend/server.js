// server.js — FixerHub v2.0 Production Server
require('dotenv').config();

const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const helmet     = require('helmet');
const morgan     = require('morgan');
const compression= require('compression');
const cron       = require('node-cron');
const path       = require('path');

const { connectDB }          = require('./config/db');
const { initFirebase }       = require('./config/firebase');
const routes                 = require('./routes/index');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const initSocket             = require('./utils/socket');
const logger                 = require('./utils/logger');
const { runForAll }          = require('./services/reputationService');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors:        { origin: process.env.CLIENT_URL || '*', credentials: true },
  pingTimeout: 60000,
});

app.set('io', io);
app.set('trust proxy', 1);

// ── Core middleware ───────────────────────────────────────────────
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy:     false,
}));
app.use(cors({
  origin:      process.env.CLIENT_URL || '*',
  credentials: true,
  methods:     ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
}));
app.use(compression());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev',
  { stream: { write: msg => logger.info(msg.trim()) } }
));

// Stripe webhook needs raw body
app.use('/api/payments/webhook',       express.raw({ type:'application/json' }));
app.use('/api/subscriptions/webhook',  express.raw({ type:'application/json' }));

app.use(express.json({ limit:'10mb' }));
app.use(express.urlencoded({ extended:true, limit:'10mb' }));

// ── API ───────────────────────────────────────────────────────────
app.use('/api', routes);

// Health at root
app.get('/', (req, res) => res.json({ service:'FixerHub API v2.0', status:'ok', docs:`${req.protocol}://${req.get('host')}/api/health` }));

// ── Error handlers ────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

// ── Socket.IO ─────────────────────────────────────────────────────
initSocket(io);

// ── Cron Jobs ─────────────────────────────────────────────────────
const setupCrons = () => {
  // Recalculate reputation scores every night at 3am
  cron.schedule(process.env.REPUTATION_CRON || '0 3 * * *', async () => {
    logger.info('[CRON] Starting reputation recalculation...');
    try { await runForAll(); }
    catch (e) { logger.error('[CRON] Reputation calc failed:', e); }
  });

  // Check subscription expirations every day at 2am
  cron.schedule('0 2 * * *', async () => {
    logger.info('[CRON] Checking subscription expirations...');
    try {
      const { Subscription } = require('./models/new_models');
      const { pushToUser }   = require('./services/pushService');
      const { PUSH }         = require('./config/firebase');
      const WorkerProfile    = require('./models/WorkerProfile');

      const expiringSoon = await Subscription.find({
        plan:   { $ne:'free' },
        status: 'active',
        current_period_end: {
          $gte: new Date(),
          $lte: new Date(Date.now() + 3 * 86400000),
        },
        cancel_at_period_end: false,
      }).lean();

      for (const sub of expiringSoon) {
        const worker = await WorkerProfile.findById(sub.worker).lean();
        if (worker) {
          const days = Math.ceil((new Date(sub.current_period_end) - Date.now()) / 86400000);
          await pushToUser(worker.user, { ...PUSH.subscriptionExpiring(sub.plan, days), data:{type:'subscription'} });
        }
      }
      logger.info(`[CRON] Notified ${expiringSoon.length} expiring subscriptions`);
    } catch (e) { logger.error('[CRON] Subscription check failed:', e); }
  });

  // Expire instant jobs every 5 minutes
  cron.schedule('*/5 * * * *', async () => {
    try {
      const { InstantJob } = require('./models/new_models');
      const result = await InstantJob.updateMany(
        { status:'open', expires_at:{ $lt: new Date() } },
        { status:'expired' }
      );
      if (result.modifiedCount > 0) {
        logger.info(`[CRON] Expired ${result.modifiedCount} instant jobs`);
      }
    } catch (e) { logger.error('[CRON] Instant job cleanup failed:', e); }
  });

  // Weekly worker level recalculation (Monday 2am)
  cron.schedule(process.env.WORKER_LEVEL_CRON || '0 2 * * 1', async () => {
    logger.info('[CRON] Starting weekly worker level update...');
    try { await runForAll(); }
    catch (e) { logger.error('[CRON] Level update failed:', e); }
  });
};

// ── Bootstrap ─────────────────────────────────────────────────────
const PORT = parseInt(process.env.PORT) || 5000;

const start = async () => {
  await connectDB();
  initFirebase();
  setupCrons();

  server.listen(PORT, () => {
    logger.info(`🚀 FixerHub API v2.0  →  http://localhost:${PORT}`);
    logger.info(`📡 Socket.IO          →  ws://localhost:${PORT}`);
    logger.info(`❤️  Health             →  http://localhost:${PORT}/api/health`);
    logger.info(`📦 Database           :  MongoDB Atlas`);
    logger.info(`🌍 Environment        :  ${process.env.NODE_ENV || 'development'}`);
  });
};

start().catch(err => {
  logger.error('❌ Startup failed:', err);
  process.exit(1);
});

module.exports = { app, server };
