const { Server } = require('socket.io');

let io;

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

    socket.on('join:customer', (customerId) => {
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

  return io;
}

function emitOrderEvent(event, order) {
  if (!io || !order) return;
  const payload = typeof order.toObject === 'function' ? order.toObject() : order;
  io.emit(event, payload);

  const customerId = payload.customer?._id || payload.customer;
  if (customerId) io.to(`customer:${customerId}`).emit(event, payload);
  if (payload._id) io.to(`order:${payload._id}`).emit(event, payload);
  io.to('staff').emit(event, payload);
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

// function emitCatalogEvent(resource, action, item) {
//   if (!io) return;
//   const payload = {
//     resource,
//     action,
//     item: item && typeof item.toObject === 'function' ? item.toObject() : item,
//   };
//   io.emit('catalog:updated', payload);
// }

module.exports = {
  initSocket,
  emitOrderEvent,
  emitTableEvent,
  emitTableDeleted,
  // emitCatalogEvent,
};
