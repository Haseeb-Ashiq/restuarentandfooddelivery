const settingsModels = require('../models/settings.models');
const userModels = require('../models/user.models');
const { emitSettingsEvent } = require('../utils/socket');

const DEFAULTS = {
  key: 'house',
  name: 'Rue & Ember',
  logoUrl: '',
  gst: 0,
  address: '12 Lantern Street',
  themeColor: '#c4512c',
  currency: 'USD',
};

const CURRENCIES = ['USD', 'PKR', 'SAR'];

function publicSettings(doc) {
  return {
    name: doc.name || DEFAULTS.name,
    logoUrl: doc.logoUrl || '',
    gst: Number.isFinite(doc.gst) ? doc.gst : 0,
    address: doc.address || DEFAULTS.address,
    themeColor: doc.themeColor || DEFAULTS.themeColor,
    currency: CURRENCIES.includes(doc.currency) ? doc.currency : DEFAULTS.currency,
  };
}

async function houseSettings() {
  let doc = await settingsModels.findOne({ key: 'house' }).exec();
  if (!doc) doc = await settingsModels.create(DEFAULTS);
  return doc;
}

async function houseAdmin(req, res) {
  const staff = await userModels.findById(req._user?._id).select('role').exec();
  if (!staff || (staff.role !== 'admin' && staff.role !== 'manager')) {
    res.status(403).json({ message: 'Only admin and manager can change settings.' });
    return null;
  }
  return staff;
}

function parseGst(value) {
  if (value === undefined || value === null || value === '') return 0;
  const gst = Number(value);
  if (!Number.isFinite(gst) || gst < 0 || gst > 100) return null;
  return Math.round(gst * 100) / 100;
}

function parseColor(value) {
  const color = String(value || '').trim();
  if (!/^#([0-9a-fA-F]{6})$/.test(color)) return null;
  return color.toLowerCase();
}

function parseCurrency(value) {
  const currency = String(value || '').trim().toUpperCase();
  if (!CURRENCIES.includes(currency)) return null;
  return currency;
}

const getSettings = async (req, res) => {
  try {
    const doc = await houseSettings();
    return res.status(200).json({ data: { settings: publicSettings(doc) } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const updateSettings = async (req, res) => {
  try {
    if (!(await houseAdmin(req, res))) return;
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ message: 'Enter a restaurant or cafe name.' });
    const gst = parseGst(req.body?.gst);
    if (gst === null) return res.status(400).json({ message: 'GST must be between 0 and 100.' });
    const themeColor = parseColor(req.body?.themeColor);
    if (!themeColor) return res.status(400).json({ message: 'Choose a valid theme color.' });
    const currency = parseCurrency(req.body?.currency);
    if (!currency) return res.status(400).json({ message: 'Choose a valid currency.' });
    const address = String(req.body?.address || '').trim();
    const logoUrl = String(req.body?.logoUrl || '').trim();
    const doc = await houseSettings();
    doc.name = name;
    doc.logoUrl = logoUrl;
    doc.gst = gst;
    doc.address = address;
    doc.themeColor = themeColor;
    doc.currency = currency;
    await doc.save();
    const settings = publicSettings(doc);
    emitSettingsEvent(settings);
    return res.status(200).json({ data: { settings } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { getSettings, updateSettings };
