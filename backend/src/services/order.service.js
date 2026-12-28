const mongoose = require('mongoose');
const orderModels = require('../models/order.models');
const customerModels = require('../models/customer.models');
const tableModels = require('../models/table.models');
const { v4 } = require('uuid');
const redisClient = require('../utils/redis');
const { emitOrderEvent, emitTableEvent } = require('../utils/socket');

const DELIVERY_STATUSES = ['pending', 'preparing', 'dispatch', 'delivered', 'completed', 'cancelled'];
const SERVICE_STATUSES = ['pending', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
const ORDER_STATUSES = ['pending', 'preparing', 'ready', 'served', 'dispatch', 'delivered', 'completed', 'cancelled'];
const OPEN_ORDER_STATUSES = ['pending', 'preparing', 'ready', 'served', 'dispatch', 'delivered'];

function statusesFor(orderType) {
  return orderType === 'delivery' ? DELIVERY_STATUSES : SERVICE_STATUSES;
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function serializeOrder(order) {
  return JSON.parse(JSON.stringify(order));
}

async function clearOrderCache() {
  const keys = await redisClient.keys('orders:*');
  if (keys.length > 0) {
    await redisClient.del(...keys);
  }
}

async function occupyTable(tableId) {
  if (!tableId || !mongoose.Types.ObjectId.isValid(tableId)) {
    fail('Choose a valid table for this dine-in order.', 400);
  }
  const table = await tableModels.findOneAndUpdate(
    { _id: tableId, status: 'available' },
    { status: 'occupied' },
    { new: true }
  ).exec();
  if (!table) {
    const existing = await tableModels.findById(tableId).exec();
    fail(existing ? 'That table is already booked.' : 'Table not found.', existing ? 409 : 404);
  }
  emitTableEvent(table);
  return table;
}

async function releaseTableIfIdle(tableId, exceptOrderId) {
  if (!tableId) return null;
  const openOrder = await orderModels.exists({
    table: tableId,
    status: { $in: OPEN_ORDER_STATUSES },
    ...(exceptOrderId ? { _id: { $ne: exceptOrderId } } : {}),
  });
  if (openOrder) return null;
  const table = await tableModels.findOneAndUpdate(
    { _id: tableId, status: 'occupied' },
    { status: 'available' },
    { new: true }
  ).exec();
  if (table) emitTableEvent(table);
  return table;
}

async function createOrder(payload) {
  const { items, customer, table, orderType, guestName, guestPhone, deliveryAddress, paymentMethod } = payload;
  const PAYMENT_METHODS = ['cod', 'jazzcash'];

  if (!Array.isArray(items) || items.length === 0) {
    fail('Add at least one dish before placing the order.', 400);
  }

  if (orderType === 'delivery') {
    if (!customer) {
      fail('Sign in with a registered guest profile to place an online order.', 401);
    }
    const registered = await customerModels.findById(customer).select('_id name phone').exec().catch(() => null);
    if (!registered) {
      fail('Sign in with a registered guest profile to place an online order.', 401);
    }
    if (!guestName?.trim() || !guestPhone?.trim() || !deliveryAddress?.line1?.trim() || !deliveryAddress?.city?.trim()) {
      fail('Delivery orders need a name, phone, street address, and city.', 400);
    }
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      fail('Choose cash on delivery or JazzCash / Mastercard.', 400);
    }
  }

  const bookedTableId = orderType === 'dine-in' ? table : undefined;
  if (bookedTableId) await occupyTable(bookedTableId);

  let order;
  try {
    order = await orderModels.create({
      orderNumber: v4(),
      customer,
      table: bookedTableId,
      orderType,
      guestName: guestName?.trim(),
      guestPhone: guestPhone?.trim(),
      deliveryAddress: orderType === 'delivery' ? {
        line1: deliveryAddress.line1.trim(),
        area: deliveryAddress.area?.trim(),
        city: deliveryAddress.city.trim(),
        notes: deliveryAddress.notes?.trim(),
      } : undefined,
      paymentMethod: orderType === 'delivery' ? paymentMethod : undefined,
      items: items.map((item) => ({ ...item, subtotal: item.unitPrice * item.quantity })),
      subtotal: items.reduce((sum, item) => sum + (item?.unitPrice * item?.quantity), 0),
      statusHistory: [{ status: 'pending', at: new Date() }],
    }).then((doc) =>
      doc.populate([
        { path: 'customer', select: 'name email' },
        { path: 'table', select: 'tableNumber capacity status' },
      ])
    );
  } catch (error) {
    if (bookedTableId) await releaseTableIfIdle(bookedTableId);
    throw error;
  }

  await clearOrderCache();
  emitOrderEvent('order:created', order);
  return serializeOrder(order);
}

async function updateOrderStatus({ id, status, cancelReason }) {
  if (!ORDER_STATUSES.includes(status)) {
    fail('Invalid order status.', 400);
  }

  const current = await orderModels.findById(id).exec();
  if (!current) fail('Order not found.', 404);
  if (!statusesFor(current.orderType).includes(status)) {
    fail(
      current.orderType === 'delivery'
        ? 'Delivery orders use pending, preparing, dispatch, delivered, completed, or cancelled.'
        : 'This order uses pending, preparing, ready, served, completed, or cancelled.',
      400
    );
  }

  const order = await orderModels.findByIdAndUpdate(
    id,
    {
      status,
      ...(status === 'cancelled' ? { cancelReason: cancelReason || 'Cancelled by staff' } : {}),
      $push: { statusHistory: { status, at: new Date() } },
    },
    { new: true }
  ).populate([
    { path: 'customer', select: 'name email' },
    { path: 'table', select: 'tableNumber capacity status' },
  ]);

  if (!order) fail('Order not found.', 404);

  if (status === 'completed' || status === 'cancelled') {
    await releaseTableIfIdle(order.table?._id || order.table, order._id);
  }

  await clearOrderCache();
  emitOrderEvent('order:status', order);
  return serializeOrder(order);
}

async function deleteOrder(id) {
  const order = await orderModels.findByIdAndDelete(id).exec();
  if (order?.table) await releaseTableIfIdle(order.table, order._id);
  await clearOrderCache();
  return order ? serializeOrder(order) : null;
}

module.exports = {
  createOrder,
  updateOrderStatus,
  deleteOrder,
};
