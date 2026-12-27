const mongoose = require('mongoose');

const designSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    kind: { type: String, enum: ['menu', 'offer'], required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    canvasJson: { type: String, required: true },
    preview: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('Design', designSchema);
