const crypto = require('crypto');
const mongoose = require('mongoose');
const orderModels = require('../models/order.models');
const customerModels = require('../models/customer.models');
const tableModels = require('../models/table.models');
const menuModels = require('../models/menu.models');
const { salePriceForMenu } = require('./menuPrice');
const redisClient = require('../utils/redis');
const { emitOrderEvent, emitTableEvent } = require('../utils/socket');
const { enqueueDeliveryOtpEmail } = require('../queues/email.queue');
const { assertPaidIntent } = require('./payment.service');
const { assertDeliveryOpen } = require('../utils/hours');

const DELIVERY_STATUSES = ['pending', 'preparing', 'ready', 'dispatch', 'delivered', 'completed', 'cancelled'];
const SERVICE_STATUSES = ['pending', 'preparing', 'ready', 'served', 'completed', 'cancelled'];
const ORDER_STATUSES = ['pending', 'preparing', 'ready', 'served', 'dispatch', 'delivered', 'completed', 'cancelled'];
const OPEN_ORDER_STATUSES = ['pending', 'preparing', 'ready', 'served', 'dispatch', 'delivered'];
const OFFER_STATUSES = ['ready', 'dispatch'];
const DELIVERY_BOY_STATUSES = ['delivered', 'completed'];

function statusesFor(orderType) {
  return orderType === 'delivery' ? DELIVERY_STATUSES : SERVICE_STATUSES;
}

function fail(message, status) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function riderId(order) {
  const rider = order?.deliveryBoy;
  if (!rider) return '';
  return String(rider._id || rider);
}

function hashOtp(orderId, otp) {
  return crypto
    .createHmac('sha256', process.env.JWT_SECRET || 'rueember-delivery')
    .update(`${orderId}:${otp}`)
    .digest('hex');
}

function publicOrder(order) {
  const payload = JSON.parse(JSON.stringify(order));
  delete payload.deliveryOtpHash;
  return payload;
}

function serializeOrder(order) {
  return publicOrder(order);
}

function orderTypeSlug(orderType) {
  if (orderType === 'takeaway') return 'takeaway';
  if (orderType === 'delivery') return 'delivery';
  return 'dinein';
}

async function nextOrderNumber(orderType) {
  const slug = orderTypeSlug(orderType);
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const digits = String(crypto.randomInt(1000, 10000));
    const orderNumber = `${digits}-${slug}`;
    const exists = await orderModels.exists({ orderNumber });
    if (!exists) return orderNumber;
  }
  return `${Date.now().toString().slice(-6)}-${slug}`;
}

function populateOrder(query) {
  return query.populate([
    { path: 'customer', select: 'name email phone' },
    { path: 'table', select: 'tableNumber capacity status' },
    { path: 'deliveryBoy', select: 'name phone role' },
  ]);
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

function isOpenOffer(order) {
  return (
    order?.orderType === 'delivery' &&
    OFFER_STATUSES.includes(order.status) &&
    !riderId(order)
  );
}

function canDeliveryBoySee(order, actorId, busy = false) {
  if (!order || order.orderType !== 'delivery') return false;
  if (riderId(order) === String(actorId)) return true;
  return !busy && isOpenOffer(order);
}

async function riderHasActiveRun(actorId, exceptOrderId) {
  if (!actorId) return false;
  return Boolean(
    await orderModels.exists({
      orderType: 'delivery',
      deliveryBoy: actorId,
      status: { $nin: ['completed', 'cancelled'] },
      ...(exceptOrderId ? { _id: { $ne: exceptOrderId } } : {}),
    })
  );
}

async function offerDelivery(order) {
  if (!order || order.orderType !== 'delivery' || riderId(order)) return order;
  if (!OFFER_STATUSES.includes(order.status)) return order;

  const offered = await populateOrder(
    orderModels.findByIdAndUpdate(
      order._id,
      { deliveryOfferedAt: order.deliveryOfferedAt || new Date() },
      { new: true }
    )
  );
  if (!offered) return order;
  await clearOrderCache();
  const payload = serializeOrder(offered);
  emitOrderEvent('delivery:offered', payload);
  return offered;
}

async function sendDeliveryOtp(order) {
  const email = order?.customer?.email;
  if (!email) {
    fail('This guest has no email for the delivery code.', 400);
  }
  const otp = String(crypto.randomInt(100000, 1000000));
  const updated = await populateOrder(
    orderModels.findByIdAndUpdate(
      order._id,
      {
        deliveryOtpHash: hashOtp(order._id, otp),
        deliveryOtpVerified: false,
        deliveryOtpSentAt: new Date(),
      },
      { new: true }
    )
  );
  await enqueueDeliveryOtpEmail({
    email,
    name: order.customer?.name || order.guestName || 'Guest',
    orderNumber: order.orderNumber,
    orderId: String(order._id),
    otp,
  });
  return updated || order;
}

async function priceOrderItems(items) {
  const ids = items.map((item) => item.menuItem).filter((id) => mongoose.Types.ObjectId.isValid(id));
  const menus = ids.length ? await menuModels.find({ _id: { $in: ids } }).exec() : [];
  const byId = new Map(menus.map((menu) => [String(menu._id), menu]));
  return items.map((item) => {
    const menu = byId.get(String(item.menuItem));
    const unitPrice = menu ? salePriceForMenu(menu) : Number(item.unitPrice) || 0;
    const quantity = Number(item.quantity) || 0;
    return {
      ...item,
      name: menu?.name || item.name,
      unitPrice,
      quantity,
      subtotal: unitPrice * quantity,
    };
  });
}

async function createOrder(payload) {
  const { items, customer, table, orderType, guestName, guestPhone, deliveryAddress, paymentMethod, paymentIntentId } = payload;
  const DELIVERY_PAYMENTS = ['cod', 'jazzcash', 'stripe'];
  const WALK_PAYMENTS = ['cash', 'stripe'];

  if (!Array.isArray(items) || items.length === 0) {
    fail('Add at least one dish before placing the order.', 400);
  }

  if (orderType === 'delivery') {
    await assertDeliveryOpen();
    if (!customer) {
      fail('Sign in with a registered guest profile to place an online order.', 401);
    }
    const registered = await customerModels.findById(customer).select('_id name phone email').exec().catch(() => null);
    if (!registered) {
      fail('Sign in with a registered guest profile to place an online order.', 401);
    }
    if (!guestName?.trim() || !guestPhone?.trim() || !deliveryAddress?.line1?.trim() || !deliveryAddress?.city?.trim()) {
      fail('Delivery orders need a name, phone, street address, and city.', 400);
    }
    if (!DELIVERY_PAYMENTS.includes(paymentMethod)) {
      fail('Choose cash on delivery or card payment.', 400);
    }
  } else if (paymentMethod && !WALK_PAYMENTS.includes(paymentMethod)) {
    fail('Choose cash on walk or card payment.', 400);
  }

  const bookedTableId = orderType === 'dine-in' ? table : undefined;
  if (bookedTableId) await occupyTable(bookedTableId);

  const pricedItems = await priceOrderItems(items);
  if (paymentMethod === 'stripe') {
    await assertPaidIntent({ paymentIntentId, items });
  }

  let order;
  try {
    const created = await orderModels.create({
      orderNumber: await nextOrderNumber(orderType),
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
      paymentMethod: paymentMethod || undefined,
      paymentStatus: paymentMethod === 'stripe' ? 'paid' : 'unpaid',
      stripePaymentIntentId: paymentMethod === 'stripe' ? paymentIntentId : undefined,
      items: pricedItems,
      subtotal: pricedItems.reduce((sum, item) => sum + (item?.unitPrice * item?.quantity), 0),
      statusHistory: [{ status: 'pending', at: new Date() }],
    });
    order = await populateOrder(orderModels.findById(created._id));
  } catch (error) {
    if (bookedTableId) await releaseTableIfIdle(bookedTableId);
    throw error;
  }

  await clearOrderCache();
  emitOrderEvent('order:created', serializeOrder(order));
  return serializeOrder(order);
}

async function updateOrderStatus({ id, status, cancelReason, actorId, actorRole }) {
  if (!ORDER_STATUSES.includes(status)) {
    fail('Invalid order status.', 400);
  }

  const current = await populateOrder(orderModels.findById(id)).exec();
  if (!current) fail('Order not found.', 404);
  if (!statusesFor(current.orderType).includes(status)) {
    fail(
      current.orderType === 'delivery'
        ? 'Delivery orders use pending, preparing, ready, dispatch, delivered, completed, or cancelled.'
        : 'This order uses pending, preparing, ready, served, completed, or cancelled.',
      400
    );
  }

  if (actorRole === 'deliveryboy') {
    if (current.orderType !== 'delivery' || riderId(current) !== String(actorId)) {
      fail('Accept this delivery before updating it.', 403);
    }
    if (!DELIVERY_BOY_STATUSES.includes(status)) {
      fail('Delivery boys can only mark an order delivered or completed.', 403);
    }
    if (status === 'delivered' && !OFFER_STATUSES.includes(current.status) && current.status !== 'delivered') {
      fail('Mark this delivery delivered after it is ready or dispatched.', 400);
    }
    if (status === 'completed') {
      if (current.status !== 'delivered' && current.status !== 'completed') {
        fail('Mark this delivery delivered before completing it.', 400);
      }
      if (!current.deliveryOtpVerified) {
        fail('Enter the guest delivery code before completing this order.', 400);
      }
    }
  }

  if (status === 'delivered' && current.orderType === 'delivery' && !current.customer?.email) {
    fail('This guest has no email for the delivery code.', 400);
  }

  let order = await populateOrder(
    orderModels.findByIdAndUpdate(
      id,
      {
        status,
        ...(status === 'cancelled' ? { cancelReason: cancelReason || 'Cancelled by staff' } : {}),
        $push: { statusHistory: { status, at: new Date() } },
      },
      { new: true }
    )
  );

  if (!order) fail('Order not found.', 404);

  if (status === 'completed' || status === 'cancelled') {
    await releaseTableIfIdle(order.table?._id || order.table, order._id);
  }

  await clearOrderCache();
  emitOrderEvent('order:status', serializeOrder(order));

  if (order.orderType === 'delivery' && OFFER_STATUSES.includes(status) && !riderId(order)) {
    order = await offerDelivery(order);
  }

  if (order.orderType === 'delivery' && status === 'delivered') {
    order = await sendDeliveryOtp(order);
    await clearOrderCache();
    emitOrderEvent('order:status', serializeOrder(order));
  }

  return serializeOrder(order);
}

async function acceptDelivery({ id, actorId, actorRole }) {
  if (actorRole !== 'deliveryboy' || !actorId) {
    fail('Only a delivery boy can accept this order.', 403);
  }

  const current = await orderModels.findById(id).exec();
  if (!current || current.orderType !== 'delivery') fail('Order not found.', 404);
  if (riderId(current) === String(actorId)) {
    const mine = await populateOrder(orderModels.findById(id)).exec();
    return serializeOrder(mine);
  }
  if (riderId(current)) fail('Another rider already accepted this delivery.', 409);
  if (!OFFER_STATUSES.includes(current.status)) {
    fail('This delivery is not ready to accept yet.', 400);
  }
  if (await riderHasActiveRun(actorId, id)) {
    fail('Finish your current delivery before accepting another.', 409);
  }

  const order = await populateOrder(
    orderModels.findOneAndUpdate(
      {
        _id: id,
        orderType: 'delivery',
        status: { $in: OFFER_STATUSES },
        $or: [{ deliveryBoy: null }, { deliveryBoy: { $exists: false } }],
      },
      { deliveryBoy: actorId, deliveryAcceptedAt: new Date() },
      { new: true }
    )
  );

  if (!order) fail('Another rider already accepted this delivery.', 409);

  await clearOrderCache();
  const payload = serializeOrder(order);
  emitOrderEvent('delivery:accepted', payload);
  emitOrderEvent('order:status', payload);
  return payload;
}

async function verifyDeliveryOtp({ id, otp, actorId, actorRole }) {
  if (actorRole !== 'deliveryboy' || !actorId) {
    fail('Only the assigned delivery boy can enter the delivery code.', 403);
  }

  const current = await orderModels.findById(id).exec();
  if (!current || current.orderType !== 'delivery') fail('Order not found.', 404);
  if (riderId(current) !== String(actorId)) {
    fail('Only the assigned delivery boy can enter the delivery code.', 403);
  }
  if (current.status !== 'delivered') {
    fail('Mark this delivery delivered before entering the guest code.', 400);
  }
  if (!current.deliveryOtpHash) {
    fail('No delivery code is waiting for this order.', 400);
  }

  const incoming = String(otp || '').trim();
  if (!/^\d{6}$/.test(incoming)) {
    fail('Enter the 6-digit delivery code from the guest.', 400);
  }

  const expected = Buffer.from(current.deliveryOtpHash, 'hex');
  const actual = Buffer.from(hashOtp(current._id, incoming), 'hex');
  if (expected.length !== actual.length || !crypto.timingSafeEqual(expected, actual)) {
    fail('That delivery code does not match.', 400);
  }

  const order = await populateOrder(
    orderModels.findByIdAndUpdate(
      id,
      { deliveryOtpVerified: true },
      { new: true }
    )
  );

  await clearOrderCache();
  const payload = serializeOrder(order);
  emitOrderEvent('order:status', payload);
  return payload;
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
  acceptDelivery,
  verifyDeliveryOtp,
  deleteOrder,
  serializeOrder,
  canDeliveryBoySee,
  isOpenOffer,
  riderHasActiveRun,
  priceOrderItems,
};
