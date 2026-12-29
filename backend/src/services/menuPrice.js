function parseDiscount(value) {
  if (value === undefined || value === null || value === '') return 0;
  const discount = Number(value);
  if (!Number.isFinite(discount) || discount < 0 || discount > 100) {
    const error = new Error('Discount must be between 0 and 100.');
    error.status = 400;
    throw error;
  }
  return discount;
}

function parseDurationMinutes(value) {
  if (value === undefined || value === null || value === '') return 0;
  const minutes = Number(value);
  if (!Number.isFinite(minutes) || minutes < 0) {
    const error = new Error('Discount duration must be at least 1 minute.');
    error.status = 400;
    throw error;
  }
  return Math.round(minutes);
}

function parseDate(value, label) {
  if (value === undefined || value === null || value === '') return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) {
    const error = new Error(`${label} is invalid.`);
    error.status = 400;
    throw error;
  }
  return date;
}

function endOfStartDay(startsAt) {
  const start = new Date(startsAt);
  if (!Number.isFinite(start.getTime())) return null;
  return new Date(start.getFullYear(), start.getMonth(), start.getDate(), 23, 59, 59, 999);
}

function effectiveEndsAt(menu) {
  if (menu?.discountEndsAt) {
    const endsAt = new Date(menu.discountEndsAt);
    if (Number.isFinite(endsAt.getTime())) return endsAt;
  }
  if (!menu?.discountStartsAt) return null;
  return endOfStartDay(menu.discountStartsAt);
}

function discountIsActive(menu, now = Date.now()) {
  const discount = Number(menu?.discount) || 0;
  if (discount <= 0) return false;
  if (menu?.discountStartsAt && new Date(menu.discountStartsAt).getTime() > now) return false;
  const endsAt = effectiveEndsAt(menu);
  if (!endsAt) return true;
  return endsAt.getTime() > now;
}

function salePrice(price, discount) {
  const original = Number(price) || 0;
  const off = Number(discount) || 0;
  if (off <= 0) return Math.round(original * 100) / 100;
  return Math.round(original * (1 - Math.min(off, 100) / 100) * 100) / 100;
}

function salePriceForMenu(menu, now = Date.now()) {
  if (!discountIsActive(menu, now)) return salePrice(menu?.price, 0);
  return salePrice(menu.price, menu.discount);
}

function clearDiscountWindow() {
  return {
    discount: 0,
    discountDurationMinutes: 0,
    discountStartsAt: null,
    discountEndsAt: null,
  };
}

function sameInstant(left, right) {
  if (!left || !right) return false;
  return new Date(left).getTime() === new Date(right).getTime();
}

function discountRange(discount, startsAtValue, endsAtValue, existing) {
  if (discount <= 0) return clearDiscountWindow();
  let startsAt = parseDate(startsAtValue, 'Discount start');
  let endsAt = parseDate(endsAtValue, 'Discount end');
  if (!startsAt) {
    const error = new Error('Pick a discount start date.');
    error.status = 400;
    throw error;
  }
  if (!endsAt) {
    endsAt = startsAt;
    startsAt = new Date();
  }
  if (endsAt && endsAt.getTime() <= startsAt.getTime()) {
    endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);
  }
  const durationMinutes = endsAt ? Math.round((endsAt.getTime() - startsAt.getTime()) / 60000) : 0;
  if (endsAt && durationMinutes < 1) {
    const error = new Error('Discount end must be after the start.');
    error.status = 400;
    throw error;
  }
  if (endsAt && endsAt.getTime() <= Date.now()) {
    const error = new Error('Discount end must be in the future.');
    error.status = 400;
    throw error;
  }
  const sameRange =
    existing &&
    sameInstant(existing.discountStartsAt, startsAt) &&
    ((!existing.discountEndsAt && !endsAt) || sameInstant(existing.discountEndsAt, endsAt));
  if (sameRange) {
    return {
      discount,
      discountDurationMinutes: durationMinutes,
      discountStartsAt: existing.discountStartsAt,
      discountEndsAt: existing.discountEndsAt || null,
    };
  }
  return {
    discount,
    discountDurationMinutes: durationMinutes,
    discountStartsAt: startsAt,
    discountEndsAt: endsAt,
  };
}

function discountWindow(discount, durationMinutes, existing) {
  if (discount <= 0) return clearDiscountWindow();
  if (durationMinutes < 1) {
    const error = new Error('Set how long the discount lasts.');
    error.status = 400;
    throw error;
  }
  const sameDuration = Number(existing?.discountDurationMinutes) === durationMinutes;
  const stillOpen = existing?.discountEndsAt && new Date(existing.discountEndsAt).getTime() > Date.now();
  if (existing && sameDuration && stillOpen) {
    return {
      discount,
      discountDurationMinutes: durationMinutes,
      discountStartsAt: existing.discountStartsAt || new Date(),
      discountEndsAt: existing.discountEndsAt,
    };
  }
  const startsAt = new Date();
  return {
    discount,
    discountDurationMinutes: durationMinutes,
    discountStartsAt: startsAt,
    discountEndsAt: new Date(startsAt.getTime() + durationMinutes * 60 * 1000),
  };
}

module.exports = {
  parseDiscount,
  parseDurationMinutes,
  discountIsActive,
  salePrice,
  salePriceForMenu,
  discountWindow,
  discountRange,
};
