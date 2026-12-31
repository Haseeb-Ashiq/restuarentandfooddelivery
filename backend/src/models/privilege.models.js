const mongoose = require('mongoose');

const accessSchema = {
  create: { type: Boolean, default: false },
  edit: { type: Boolean, default: false },
  delete: { type: Boolean, default: false },
  view: { type: Boolean, default: false },
};

const privilegeSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  dashboard: accessSchema,
  newticket: accessSchema,
  categories: accessSchema,
  menu: accessSchema,
  media: accessSchema,
  designs: accessSchema,
  tables: accessSchema,
  orders: accessSchema,
  guests: accessSchema,
  team: accessSchema,
  message: accessSchema,
  reports: accessSchema,
  settings: accessSchema,
}, { timestamps: true });

module.exports = mongoose.model('Privilege', privilegeSchema);
