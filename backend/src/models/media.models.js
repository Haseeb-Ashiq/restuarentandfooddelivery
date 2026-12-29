const mongoose = require('mongoose');

const mediaSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  url: { type: String, required: true, unique: true, trim: true },
  filename: { type: String, trim: true },
  mimeType: { type: String, trim: true },
  source: { type: String, enum: ['upload', 'menu', 'category', 'design'], default: 'upload' },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('Media', mediaSchema);
