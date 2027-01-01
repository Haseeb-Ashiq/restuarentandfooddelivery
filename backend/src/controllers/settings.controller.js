const settingsModels = require('../models/settings.models');
const { emitSettingsEvent } = require('../utils/socket');
const { defaultHours, normalizeHours, parseHours } = require('../utils/hours');

const DEFAULTS = {
  key: 'house',
  name: 'Rue & Ember',
  logoUrl: '',
  gst: 0,
  address: '12 Lantern Street',
  themeColor: '#c4512c',
  currency: 'USD',
  hours: defaultHours(),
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
    hours: normalizeHours(doc.hours),
  };
}

async function houseSettings() {
  let doc = await settingsModels.findOne({ key: 'house' }).exec();
  if (!doc) doc = await settingsModels.create(DEFAULTS);
  if (!Array.isArray(doc.hours) || doc.hours.length !== 7) {
    doc.hours = normalizeHours(doc.hours);
    await doc.save();
  }
  return doc;
}

async function houseAdmin(req, res) {
  const { loadStaffById } = require('../services/privilege.service');
  const staff = req._staff || await loadStaffById(req._user?._id);
  const { hasPrivilege } = require('../utils/privileges');
  if (!staff || !hasPrivilege(staff, 'settings', 'edit')) {
    res.status(403).json({ message: 'You do not have privilege for this action.' });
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
    const hours = req.body?.hours === undefined ? normalizeHours(doc.hours) : parseHours(req.body.hours);
    if (!hours) return res.status(400).json({ message: 'Enter valid opening and closing times for each open day.' });
    doc.name = name;
    doc.logoUrl = logoUrl;
    doc.gst = gst;
    doc.address = address;
    doc.themeColor = themeColor;
    doc.currency = currency;
    doc.hours = hours;
    await doc.save();
    const settings = publicSettings(doc);
    emitSettingsEvent(settings);
    return res.status(200).json({ data: { settings } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { getSettings, updateSettings };
