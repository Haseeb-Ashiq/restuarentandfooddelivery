const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
    // user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Optional if registered user
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    password:{type:String},
    loyaltyPoints: { type: Number, default: 0 },
    token:{type:String},
    notes: { type: String },
    image: { name: { type: String }, url: { type: String } },
}, { timestamps: true });

module.exports = mongoose.model('Customer', customerSchema);
