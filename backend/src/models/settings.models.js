const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'house', unique: true },
    name: { type: String, trim: true, default: 'Rue & Ember' },
    logoUrl: { type: String, trim: true, default: '' },
    gst: { type: Number, default: 0, min: 0, max: 100 },
    address: { type: String, trim: true, default: '12 Lantern Street' },
    themeColor: { type: String, trim: true, default: '#c4512c' },
    currency: { type: String, trim: true, default: 'USD', enum: ['USD', 'PKR', 'SAR'] },
    hours: [{
      day: { type: Number, min: 0, max: 6 },
      closed: { type: Boolean, default: false },
      open: { type: String, trim: true, default: '11:00' },
      close: { type: String, trim: true, default: '23:00' },
    }],
  },
  { timestamps: true },
);

module.exports = mongoose.model('Settings', settingsSchema);
