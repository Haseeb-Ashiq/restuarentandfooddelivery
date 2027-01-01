const DAY_COUNT = 7;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function defaultDay(day) {
  return { day, closed: false, open: '11:00', close: '23:00' };
}

function defaultHours() {
  return Array.from({ length: DAY_COUNT }, (_, day) => defaultDay(day));
}

function asTime(value, fallback) {
  const time = String(value || '').trim().slice(0, 5);
  return TIME_RE.test(time) ? time : fallback;
}

function normalizeHours(raw) {
  const source = Array.isArray(raw) ? raw : [];
  return defaultHours().map((fallback) => {
    const incoming = source.find((entry) => Number(entry?.day) === fallback.day) || source[fallback.day] || {};
    return {
      day: fallback.day,
      closed: incoming.closed === true || incoming.closed === 'true',
      open: asTime(incoming.open, fallback.open),
      close: asTime(incoming.close, fallback.close),
    };
  });
}

function parseHours(raw) {
  if (raw === undefined) return defaultHours();
  if (!Array.isArray(raw) || raw.length === 0) return null;
  const hours = [];
  for (let day = 0; day < DAY_COUNT; day += 1) {
    const incoming = raw.find((entry) => Number(entry?.day) === day) || raw[day] || {};
    const closed = incoming.closed === true || incoming.closed === 'true';
    const open = String(incoming.open || '').trim().slice(0, 5);
    const close = String(incoming.close || '').trim().slice(0, 5);
    if (!closed && (!TIME_RE.test(open) || !TIME_RE.test(close) || open === close)) return null;
    hours.push({
      day,
      closed,
      open: TIME_RE.test(open) ? open : '11:00',
      close: TIME_RE.test(close) ? close : '23:00',
    });
  }
  return hours;
}

const HOUSE_TZ = 'Asia/Karachi';

function minutesOf(time) {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

function zonedNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: HOUSE_TZ,
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const weekday = parts.find((part) => part.type === 'weekday')?.value;
  const hour = Number(parts.find((part) => part.type === 'hour')?.value || 0);
  const minute = Number(parts.find((part) => part.type === 'minute')?.value || 0);
  const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { day: dayMap[weekday] ?? date.getDay(), minutes: hour * 60 + minute };
}

function isOpenAt(hours, date = new Date()) {
  const schedule = normalizeHours(hours);
  const now = zonedNow(date);
  const today = schedule[now.day];
  const yesterday = schedule[(now.day + 6) % 7];

  if (yesterday && !yesterday.closed && minutesOf(yesterday.close) <= minutesOf(yesterday.open) && now.minutes < minutesOf(yesterday.close)) {
    return true;
  }
  if (!today || today.closed) return false;
  const open = minutesOf(today.open);
  const close = minutesOf(today.close);
  if (close > open) return now.minutes >= open && now.minutes < close;
  return now.minutes >= open;
}

async function assertDeliveryOpen() {
  const settingsModels = require('../models/settings.models');
  const doc = await settingsModels.findOne({ key: 'house' }).exec();
  if (!isOpenAt(doc?.hours)) {
    const error = new Error('Online delivery is closed right now.');
    error.status = 400;
    throw error;
  }
}

module.exports = {
  defaultHours,
  normalizeHours,
  parseHours,
  isOpenAt,
  assertDeliveryOpen,
};
