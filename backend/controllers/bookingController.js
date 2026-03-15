// controllers/bookingController.js
const WorkerProfile  = require('../models/WorkerProfile');
const { Booking, Payment, Notification, Message } = require('../models/index');

const FEE = parseFloat(process.env.PLATFORM_FEE_PERCENT || '8');

// POST /api/bookings
exports.create = async (req, res, next) => {
  try {
    const { worker_id, category_id, description, address, scheduled_at,
            estimated_hours, quoted_price, client_images = [] } = req.body;

    const worker = await WorkerProfile.findById(worker_id);
    if (!worker) return res.status(404).json({ success: false, message: 'Worker not found' });

    const booking = await Booking.create({
      client:   req.user._id,
      worker:   worker_id,
      category: category_id,
      description, address, scheduled_at, estimated_hours, quoted_price, client_images,
    });

    // Notify worker
    await Notification.create({
      user:  worker.user,
      type:  'booking_request',
      title: 'New Booking Request',
      body:  `${req.user.full_name} wants to hire you`,
      data:  { booking_id: booking._id },
    });

    // Emit via socket if available
    const io = req.app.get('io');
    if (io) io.to(`user:${worker.user}`).emit('notification', { type:'booking_request' });

    res.status(201).json({ success: true, data: booking });
  } catch (err) { next(err); }
};

// GET /api/bookings/:id
exports.getById = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('client', 'full_name avatar_url phone')
      .populate('worker')
      .populate({ path:'worker', populate:{ path:'user', select:'full_name avatar_url phone' } })
      .populate('category', 'name emoji');

    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    // Check access
    const worker     = await WorkerProfile.findOne({ user: req.user._id });
    const isInvolved = booking.client._id.equals(req.user._id) ||
                       (worker && booking.worker._id.equals(worker._id)) ||
                       req.user.role === 'admin';
    if (!isInvolved) return res.status(403).json({ success: false, message: 'Access denied' });

    // Get payment if exists
    const payment = await Payment.findOne({ booking: booking._id });

    res.json({ success: true, data: { ...booking.toObject(), payment } });
  } catch (err) { next(err); }
};

// GET /api/bookings/my
exports.listMine = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const worker = await WorkerProfile.findOne({ user: req.user._id });
    const filter = worker
      ? { worker: worker._id }
      : { client: req.user._id };
    if (status) filter.status = status;

    const [bookings, total] = await Promise.all([
      Booking.find(filter)
        .populate('client', 'full_name avatar_url')
        .populate({ path:'worker', populate:{ path:'user', select:'full_name avatar_url' } })
        .populate('category', 'name emoji')
        .sort({ createdAt: -1 })
        .skip((parseInt(page)-1)*parseInt(limit))
        .limit(parseInt(limit)).lean(),
      Booking.countDocuments(filter),
    ]);

    res.json({ success: true, data: bookings, total });
  } catch (err) { next(err); }
};

// PATCH /api/bookings/:id/status
exports.updateStatus = async (req, res, next) => {
  try {
    const { status, cancellation_reason, actual_hours, final_price } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Not found' });

    const worker = await WorkerProfile.findOne({ user: req.user._id });

    // Permission check
    const clientStatuses = ['cancelled_client','confirmed'];
    const workerStatuses = ['accepted','in_progress','completed','cancelled_worker'];

    if (clientStatuses.includes(status) && !booking.client.equals(req.user._id))
      return res.status(403).json({ success: false, message: 'Only client can do this' });
    if (workerStatuses.includes(status) && (!worker || !booking.worker.equals(worker._id)))
      return res.status(403).json({ success: false, message: 'Only worker can do this' });

    // Update fields
    booking.status = status;
    if (cancellation_reason) booking.cancellation_reason = cancellation_reason;
    if (actual_hours)  booking.actual_hours  = actual_hours;
    if (final_price)   booking.final_price   = final_price;
    if (status === 'in_progress') booking.started_at   = new Date();
    if (status === 'completed')   booking.completed_at = new Date();
    if (status === 'confirmed')   booking.confirmed_at = new Date();
    await booking.save();

    // Release escrow when client confirms
    if (status === 'confirmed') {
      const payment = await Payment.findOne({ booking: booking._id });
      if (payment) {
        payment.escrow_status = 'released';
        payment.status        = 'released';
        payment.released_at   = new Date();
        await payment.save();

        // Credit worker
        await WorkerProfile.findByIdAndUpdate(booking.worker, {
          $inc: { total_earnings: payment.worker_net, pending_payout: payment.worker_net, jobs_completed: 1 },
        });

        // Notify worker
        if (worker) {
          await Notification.create({
            user:  worker.user,
            type:  'payment_released',
            title: 'Payment Released!',
            body:  `Your earnings of $${payment.worker_net} have been released`,
            data:  { booking_id: booking._id },
          });
          const io = req.app.get('io');
          if (io) io.to(`user:${worker.user}`).emit('payment_released', { amount: payment.worker_net });
        }
      }
    }

    // Increment cancelled count for worker
    if (status === 'cancelled_worker' && worker) {
      await WorkerProfile.findByIdAndUpdate(worker._id, { $inc: { jobs_cancelled: 1 } });
    }

    res.json({ success: true, data: booking });
  } catch (err) { next(err); }
};

// GET /api/bookings/:id/messages
exports.getMessages = async (req, res, next) => {
  try {
    const { page = 1, limit = 50 } = req.query;
    const messages = await Message.find({ booking: req.params.id, is_deleted: false })
      .populate('sender',   'full_name avatar_url')
      .populate('receiver', 'full_name avatar_url')
      .sort({ createdAt: 1 })
      .skip((parseInt(page)-1)*parseInt(limit))
      .limit(parseInt(limit)).lean();

    // Mark as read
    await Message.updateMany(
      { booking: req.params.id, receiver: req.user._id, is_read: false },
      { is_read: true, read_at: new Date() }
    );

    res.json({ success: true, data: messages });
  } catch (err) { next(err); }
};

// POST /api/bookings/:id/messages
exports.sendMessage = async (req, res, next) => {
  try {
    const { receiver_id, content, msg_type = 'text', media_url } = req.body;
    const msg = await Message.create({
      booking:  req.params.id,
      sender:   req.user._id,
      receiver: receiver_id,
      content, msg_type, media_url,
    });

    const populated = await msg.populate('sender', 'full_name avatar_url');
    const io = req.app.get('io');
    if (io) {
      io.to(`booking:${req.params.id}`).emit('new_message', populated);
      io.to(`user:${receiver_id}`).emit('notification', { type:'new_message', body: content?.slice(0,80) });
    }

    res.status(201).json({ success: true, data: populated });
  } catch (err) { next(err); }
};

// POST /api/bookings/:booking_id/reviews
exports.createReview = async (req, res, next) => {
  try {
    const { Review } = require('../models/index');
    const booking = await Booking.findById(req.params.booking_id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.status !== 'confirmed') return res.status(400).json({ success: false, message: 'Job must be confirmed first' });
    if (!booking.client.equals(req.user._id)) return res.status(403).json({ success: false, message: 'Access denied' });

    const exists = await Review.findOne({ booking: booking._id, reviewer: req.user._id });
    if (exists) return res.status(409).json({ success: false, message: 'Already reviewed' });

    const worker = await WorkerProfile.findById(booking.worker);
    const review = await Review.create({
      booking:       booking._id,
      reviewer:      req.user._id,
      reviewee:      worker.user,
      reviewer_role: 'client',
      ...req.body,
    });

    res.status(201).json({ success: true, data: review });
  } catch (err) { next(err); }
};

// GET /api/bookings/earnings/chart
exports.earningsChart = async (req, res, next) => {
  try {
    const months  = parseInt(req.query.months) || 6;
    const worker  = await WorkerProfile.findOne({ user: req.user._id });
    if (!worker) return res.status(404).json({ success: false, message: 'Profile not found' });

    const since = new Date();
    since.setMonth(since.getMonth() - months);

    const chart = await Booking.aggregate([
      { $match: { worker: worker._id, status:'confirmed', scheduled_at: { $gte: since } } },
      { $group: {
        _id: { year:{ $year:'$scheduled_at' }, month:{ $month:'$scheduled_at' } },
        earnings:  { $sum: '$worker_earnings' },
        job_count: { $sum: 1 },
      }},
      { $sort: { '_id.year':1, '_id.month':1 } },
      { $project: {
        _id: 0,
        month: { $concat:[
          { $arrayElemAt:[ ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], '$_id.month'] },
        ]},
        earnings: 1, job_count: 1,
      }},
    ]);

    res.json({ success: true, data: chart });
  } catch (err) { next(err); }
};
