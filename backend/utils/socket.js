// utils/socket.js
const jwt     = require('jsonwebtoken');
const { Message, Notification } = require('../models/index');

const initSocket = (io) => {
  // Auth middleware
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token || socket.handshake.query?.token;
    if (!token) return next(new Error('Authentication required'));
    try {
      socket.user = jwt.verify(token, process.env.JWT_SECRET);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const { id: userId } = socket.user;
    console.log(`🔌 Socket: user=${userId} connected`);

    // Join personal room
    socket.join(`user:${userId}`);

    // Join booking room
    socket.on('join_booking',  id => socket.join(`booking:${id}`));
    socket.on('leave_booking', id => socket.leave(`booking:${id}`));

    // Chat message
    socket.on('send_message', async (data, ack) => {
      try {
        const { booking_id, receiver_id, content, msg_type = 'text' } = data;
        const msg = await Message.create({ booking:booking_id, sender:userId, receiver:receiver_id, content, msg_type });
        const pop = await msg.populate('sender', 'full_name avatar_url');
        io.to(`booking:${booking_id}`).emit('new_message', pop);

        const notif = await Notification.create({
          user: receiver_id, type:'new_message',
          title:'New Message', body: content?.slice(0,80),
          data: { booking_id },
        });
        io.to(`user:${receiver_id}`).emit('notification', notif);
        if (ack) ack({ success: true, data: pop });
      } catch (err) {
        if (ack) ack({ success: false, message: err.message });
      }
    });

    // GPS update (worker only)
    socket.on('location_update', ({ booking_id, latitude, longitude, accuracy_m }) => {
      io.to(`booking:${booking_id}`).emit('worker_location', { latitude, longitude, accuracy_m, timestamp: new Date() });
    });

    // Typing
    socket.on('typing',      ({ booking_id }) => socket.to(`booking:${booking_id}`).emit('user_typing',      { user_id: userId }));
    socket.on('stop_typing', ({ booking_id }) => socket.to(`booking:${booking_id}`).emit('user_stop_typing', { user_id: userId }));

    socket.on('disconnect', () => console.log(`🔌 Socket: user=${userId} disconnected`));
  });
};

module.exports = initSocket;
