const mongoose = require('mongoose');

const customerMessageSchema = new mongoose.Schema({
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    body: { type: String, required: true, trim: true },
    from: { type: String, enum: ['guest', 'house'], default: 'guest' },
}, { timestamps: true });

module.exports = mongoose.model('CustomerMessage', customerMessageSchema);
