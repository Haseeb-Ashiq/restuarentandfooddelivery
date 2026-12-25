const mongoose = require('mongoose');

const customerMessageSchema = new mongoose.Schema({
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    body: { type: String, required: true, trim: true },
    from: { type: String, enum: ['guest', 'house'], default: 'guest' },
    staff: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    staffName: { type: String, trim: true },
    staffRole: { type: String, trim: true },
}, { timestamps: true });

module.exports = mongoose.model('CustomerMessage', customerMessageSchema);
