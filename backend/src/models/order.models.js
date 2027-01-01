const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema({
  menuItem: { type: mongoose.Schema.Types.ObjectId, ref: 'MenuItem', required: true },
  name: { type: String, required: true }, // Embedded name to preserve historical data
  unitPrice: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 },
  subtotal: { type: Number, required: true },
  specialInstructions: { type: String }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderNumber: { type: String, required: true, unique: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer' },
  table: { type: mongoose.Schema.Types.ObjectId, ref: 'Table' }, // Null for takeaway/delivery
  orderType: { type: String, enum: ['dine-in', 'takeaway', 'delivery'], default: 'dine-in' },
  guestName: { type: String, trim: true },
  guestPhone: { type: String, trim: true },
  deliveryAddress: {
    line1: { type: String, trim: true },
    area: { type: String, trim: true },
    city: { type: String, trim: true },
    notes: { type: String, trim: true },
  },
  paymentMethod: { type: String, enum: ['cod', 'cash', 'jazzcash', 'stripe'] },
  paymentStatus: { type: String, enum: ['unpaid', 'paid'], default: 'unpaid' },
  stripePaymentIntentId: { type: String, trim: true },
  deliveryBoy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deliveryOfferedAt: { type: Date },
  deliveryAcceptedAt: { type: Date },
  deliveryOtpHash: { type: String },
  deliveryOtpVerified: { type: Boolean, default: false },
  deliveryOtpSentAt: { type: Date },
  items: [orderItemSchema],
  subtotal: { type: Number, required: true, default: 0 },
  status: { 
    type: String, 
    enum: ['pending', 'preparing', 'ready', 'served', 'dispatch', 'delivered', 'completed', 'cancelled'], 
    default: 'pending' 
  },
  statusHistory: [{
    status: { type: String },
    at: { type: Date, default: Date.now },
  }],
  cancelReason: { type: String },
  // createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' } // Staff who took the order
}, { timestamps: true });

module.exports = mongoose.model('Order', orderSchema);