const { Server } = require('socket.io');
const {Redis}= require('ioredis');
let io;
const MESSAGE_CHANNEL = 'rueember:messages';
const pub=new Redis({
  host:'127.0.0.1',
  port:'6379'
})
const sub=new Redis({
  host:'127.0.0.1',
  port:'6379'
})

function messagePayload(message) {
  const payload = typeof message.toObject === 'function' ? message.toObject() : { ...message };
  if (payload._id) payload._id = String(payload._id);
  if (payload.customer) payload.customer = String(payload.customer._id || payload.customer);
  if (payload.staff) payload.staff = String(payload.staff._id || payload.staff);
  return payload;
}

function deliverMessage(payload) {
  if (!io || !payload) return;
  const customerId = payload.customer?._id || payload.customer;
  const rooms = customerId ? io.to(`customer:${customerId}`).to('house') : io.to('house');
  rooms.emit('message:created', payload);
}

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PATCH'],
    },
  });

  io.on('connection', (socket) => {
    socket.on('join:staff', () => {
      socket.join('staff');
    });

    socket.on('join:delivery', () => {
      socket.join('delivery');
    });

    socket.on('join:house', () => {
      socket.join('house');
    });

    socket.on('join:customer',  (customerId) => {
      if (typeof customerId === 'string' && customerId.trim()) {
        socket.join(`customer:${customerId}`);
      }
    });
    socket.on('join:order', (orderId) => {
      if (typeof orderId === 'string' && orderId.trim()) {
        socket.join(`order:${orderId}`);
      }
    });
  });

  sub.subscribe(MESSAGE_CHANNEL).catch((error) => {
    console.error('Redis message subscribe error:', error.message);
  });
  sub.on('message', (channel, raw) => {
    if (channel !== MESSAGE_CHANNEL) return;
    try {
      deliverMessage(JSON.parse(raw));
    } catch (error) {
      console.error('Redis message payload error:', error.message);
    }
  });

  return io;
}

function emitOrderEvent(event, order) {
  if (!io || !order) return;
  const payload = typeof order.toObject === 'function' ? order.toObject() : { ...order };
  delete payload.deliveryOtpHash;
  io.emit(event, payload);

  const customerId = payload.customer?._id || payload.customer;
  if (customerId) io.to(`customer:${customerId}`).emit(event, payload);
  if (payload._id) io.to(`order:${payload._id}`).emit(event, payload);
  io.to('staff').emit(event, payload);
  io.to('delivery').emit(event, payload);
}

function emitTableEvent(table) {
  if (!io || !table) return;
  const payload = typeof table.toObject === 'function' ? table.toObject() : table;
  io.emit('table:updated', payload);
}

function emitTableDeleted(tableId) {
  if (!io || !tableId) return;
  io.emit('table:deleted', { _id: String(tableId) });
}

function emitSettingsEvent(settings) {
  if (!io || !settings) return;
  io.emit('settings:updated', settings);
}

async function emitMessageEvent(message) {
  if (!message) return;
  const payload = messagePayload(message);
  try {
    await pub.publish(MESSAGE_CHANNEL, JSON.stringify(payload));
  } catch (error) {
    console.error('Redis message publish error:', error.message);
    deliverMessage(payload);
  }
}

module.exports = {
  initSocket,
  emitOrderEvent,
  emitTableEvent,
  emitTableDeleted,
  emitSettingsEvent,
  emitMessageEvent,
};
