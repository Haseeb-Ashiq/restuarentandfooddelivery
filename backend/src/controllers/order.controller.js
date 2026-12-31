const mongoose = require("mongoose");
const orderModels = require("../models/order.models");
const userModels = require("../models/user.models");
const redisClient = require("../utils/redis");
const { runOrderJob } = require("../queues/order.queue");
const { serializeOrder, canDeliveryBoySee, riderHasActiveRun } = require("../services/order.service");
const { hasPrivilege } = require("../utils/privileges");
const { loadStaffById } = require("../services/privilege.service");

const ORDER_STATUSES = ['pending', 'preparing', 'ready', 'served', 'dispatch', 'delivered', 'completed', 'cancelled'];
const ORDER_TYPES = ['dine-in', 'takeaway', 'delivery'];

const addOrder = async (req, res) => {
    try {
        const result = await runOrderJob('create', req.body);
        return res.status(201).json({ data: { order: result.order } })
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message });
    }
}




const getOrders = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
        const skip = (page - 1) * limit;
        const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
        const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
        const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
        const customer = typeof req.query.customer === 'string' ? req.query.customer.trim() : '';
        const tzOffset = Number.parseInt(req.query.tzOffset, 10);
        const staff = req._user?._id
            ? await userModels.findById(req._user._id).select('role').exec()
            : null;
        const match = {};

        if (ORDER_STATUSES.includes(status)) {
            match.status = status;
        }

        if (/^[a-fA-F0-9]{24}$/.test(customer)) {
            match.customer = new mongoose.Types.ObjectId(customer);
        }

        if (q) {
            const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            match.$or = [{ orderNumber: { $regex: escaped, $options: 'i' } }];
            if (/^[a-fA-F0-9]{24}$/.test(q)) {
                match.$or.push({ _id: new mongoose.Types.ObjectId(q) });
            }
        }

        if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
            const [year, month, day] = date.split('-').map(Number);
            const offsetMinutes = Number.isFinite(tzOffset) ? tzOffset : 0;
            const start = new Date(Date.UTC(year, month - 1, day) + offsetMinutes * 60 * 1000);
            const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
            match.createdAt = { $gte: start, $lt: end };
        }

        const riderBusy = staff?.role === 'deliveryboy' ? await riderHasActiveRun(staff._id) : false;
        if (staff?.role === 'deliveryboy') {
            match.orderType = 'delivery';
            match.$and = [
                ...(match.$and || []),
                riderBusy
                    ? { deliveryBoy: staff._id }
                    : {
                        $or: [
                            { deliveryBoy: staff._id },
                            {
                                status: { $in: ['ready', 'dispatch'] },
                                $or: [{ deliveryBoy: null }, { deliveryBoy: { $exists: false } }],
                            },
                        ],
                    },
            ];
        }

        let cachekey = `orders:page:${page}:limit:${limit}:status:${status || 'all'}:q:${q}:date:${date}:customer:${customer}:tz:${Number.isFinite(tzOffset) ? tzOffset : ''}:rider:${staff?.role === 'deliveryboy' ? String(staff._id) : 'all'}:busy:${riderBusy ? 1 : 0}:pop:3`;
        let cachedData = await redisClient.get(cachekey);
        if (cachedData) {
            const parsed = JSON.parse(cachedData);
            parsed.data.orders = (parsed.data.orders || []).map((order) => serializeOrder(order));
            return res.status(201).json(parsed)
        }
        const pipeline = [];
        if (Object.keys(match).length > 0) pipeline.push({ $match: match });
        pipeline.push({
            $facet: {
                orders: [
                    { $sort: { createdAt: -1 } },
                    { $skip: skip },
                    { $limit: limit }
                    // { $project: { password: 0, token: 0 } } // Excludes password field
                ],
                totalCount: [
                    { $count: "count" }
                ]
            }
        });
        const result = await orderModels.aggregate(pipeline);
        const totalOrders = result[0].totalCount[0]?.count || 0;
        const totalPages = Math.ceil(totalOrders / limit);
        const orders = (await orderModels.populate(result[0].orders, [
            { path: 'customer', select: 'name email phone' },
            { path: 'table', select: 'tableNumber capacity status' },
            { path: 'deliveryBoy', select: 'name phone role' },
        ])).map((order) => serializeOrder(order));

        const responseData = {
            data: {
                orders,
                pagination: {
                    totalOrders,
                    totalPages,
                    currentPage: page,
                    limit
                }
            }
        };
        await redisClient.setex(cachekey, 3600, JSON.stringify(responseData));
        return res.status(200).json(responseData)
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const updateOrderStatus = async (req, res) => {
    try {
        const staff = await userModels.findById(req._user?._id).select('role').exec();
        const result = await runOrderJob('status', {
            id: req.params.id,
            status: req.body.status,
            cancelReason: req.body.cancelReason,
            actorId: staff?._id,
            actorRole: staff?.role,
        });
        return res.status(200).json({ data: { order: result.order } });
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message });
    }
}

const acceptDelivery = async (req, res) => {
    try {
        const staff = await userModels.findById(req._user?._id).select('role').exec();
        const result = await runOrderJob('accept', {
            id: req.params.id,
            actorId: staff?._id,
            actorRole: staff?.role,
        });
        return res.status(200).json({ data: { order: result.order } });
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message });
    }
}

const verifyDeliveryOtp = async (req, res) => {
    try {
        const staff = await userModels.findById(req._user?._id).select('role').exec();
        const result = await runOrderJob('verify-otp', {
            id: req.params.id,
            otp: req.body.otp,
            actorId: staff?._id,
            actorRole: staff?.role,
        });
        return res.status(200).json({ data: { order: result.order } });
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message });
    }
}

const getOrder = async (req, res) => {
    try {
        const order = await orderModels.findById(req.params.id)
            .populate([
                { path: 'customer', select: 'name email phone' },
                { path: 'table', select: 'tableNumber capacity status' },
                { path: 'deliveryBoy', select: 'name phone role' },
            ])
            .exec()
        if (!order) return res.status(404).json({ message: 'Order not found.' })
        const staff = req._user?._id
            ? await userModels.findById(req._user._id).select('role').exec()
            : null;
        if (staff?.role === 'deliveryboy') {
            const busy = await riderHasActiveRun(staff._id, order._id);
            if (!canDeliveryBoySee(order, staff._id, busy)) {
                return res.status(404).json({ message: 'Order not found.' })
            }
        }
        return res.status(200).json({ data: { order: serializeOrder(order) } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const deleteOrder = async (req, res) => {
    try {
        await runOrderJob('delete', { id: req.params.id });
        return res.status(201).json({ msg: 'order deleted.' })
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message })
    }
}


function timezoneFromOffset(offsetMinutes) {
    const total = -offsetMinutes;
    const sign = total >= 0 ? '+' : '-';
    const abs = Math.abs(total);
    const hours = String(Math.floor(abs / 60)).padStart(2, '0');
    const minutes = String(abs % 60).padStart(2, '0');
    return `${sign}${hours}:${minutes}`;
}

function localBounds(tzOffset) {
    const offset = Number.isFinite(tzOffset) ? tzOffset : 0;
    const shifted = new Date(Date.now() - offset * 60 * 1000);
    const year = shifted.getUTCFullYear();
    const month = shifted.getUTCMonth();
    const day = shifted.getUTCDate();
    const todayStart = new Date(Date.UTC(year, month, day) + offset * 60 * 1000);
    const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
    const monthStart = new Date(Date.UTC(year, month, 1) + offset * 60 * 1000);
    const monthEnd = new Date(Date.UTC(year, month + 1, 1) + offset * 60 * 1000);
    const yearStart = new Date(Date.UTC(year, month - 11, 1) + offset * 60 * 1000);
    return { offset, year, month, todayStart, todayEnd, monthStart, monthEnd, yearStart };
}

const getSalesStats = async (req, res) => {
    try {
        const staff = await loadStaffById(req._user?._id);
        if (!staff || !hasPrivilege(staff, 'reports', 'view')) {
            return res.status(403).json({ message: 'You do not have privilege for this action.' });
        }

        const tzOffset = Number.parseInt(req.query.tzOffset, 10);
        const bounds = localBounds(tzOffset);
        const timezone = timezoneFromOffset(bounds.offset);
        const sold = { status: { $ne: 'cancelled' } };

        const [todayAgg, monthAgg, totalAgg, hourlyAgg, monthlyAgg, statusAgg, typeAgg] = await Promise.all([
            orderModels.aggregate([
                { $match: { ...sold, createdAt: { $gte: bounds.todayStart, $lt: bounds.todayEnd } } },
                { $group: { _id: null, revenue: { $sum: '$subtotal' }, orders: { $sum: 1 } } },
            ]),
            orderModels.aggregate([
                { $match: { ...sold, createdAt: { $gte: bounds.monthStart, $lt: bounds.monthEnd } } },
                { $group: { _id: null, revenue: { $sum: '$subtotal' }, orders: { $sum: 1 } } },
            ]),
            orderModels.aggregate([
                { $match: sold },
                { $group: { _id: null, revenue: { $sum: '$subtotal' }, orders: { $sum: 1 } } },
            ]),
            orderModels.aggregate([
                { $match: { ...sold, createdAt: { $gte: bounds.todayStart, $lt: bounds.todayEnd } } },
                {
                    $group: {
                        _id: { $hour: { date: '$createdAt', timezone } },
                        revenue: { $sum: '$subtotal' },
                        orders: { $sum: 1 },
                    },
                },
            ]),
            orderModels.aggregate([
                { $match: { ...sold, createdAt: { $gte: bounds.yearStart, $lt: bounds.monthEnd } } },
                {
                    $group: {
                        _id: {
                            year: { $year: { date: '$createdAt', timezone } },
                            month: { $month: { date: '$createdAt', timezone } },
                        },
                        revenue: { $sum: '$subtotal' },
                        orders: { $sum: 1 },
                    },
                },
            ]),
            orderModels.aggregate([
                { $group: { _id: '$status', orders: { $sum: 1 } } },
            ]),
            orderModels.aggregate([
                { $group: { _id: '$orderType', orders: { $sum: 1 } } },
            ]),
        ]);

        const hourlyMap = new Map(hourlyAgg.map((row) => [row._id, row]));
        const todaySales = Array.from({ length: 24 }, (_, hour) => ({
            hour,
            label: `${String(hour).padStart(2, '0')}:00`,
            revenue: hourlyMap.get(hour)?.revenue || 0,
            orders: hourlyMap.get(hour)?.orders || 0,
        }));

        const monthlyMap = new Map(monthlyAgg.map((row) => [`${row._id.year}-${row._id.month}`, row]));
        const monthSales = Array.from({ length: 12 }, (_, index) => {
            const date = new Date(Date.UTC(bounds.year, bounds.month - 11 + index, 1));
            const year = date.getUTCFullYear();
            const month = date.getUTCMonth() + 1;
            const row = monthlyMap.get(`${year}-${month}`);
            return {
                year,
                month,
                label: date.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }),
                revenue: row?.revenue || 0,
                orders: row?.orders || 0,
            };
        });

        return res.status(200).json({
            data: {
                revenue: {
                    today: todayAgg[0]?.revenue || 0,
                    month: monthAgg[0]?.revenue || 0,
                    total: totalAgg[0]?.revenue || 0,
                    todayOrders: todayAgg[0]?.orders || 0,
                    monthOrders: monthAgg[0]?.orders || 0,
                    totalOrders: totalAgg[0]?.orders || 0,
                },
                todaySales,
                monthSales,
                statusBreakdown: ORDER_STATUSES.map((status) => ({
                    status,
                    orders: statusAgg.find((row) => row._id === status)?.orders || 0,
                })),
                typeBreakdown: ORDER_TYPES.map((orderType) => ({
                    orderType,
                    orders: typeAgg.find((row) => row._id === orderType)?.orders || 0,
                })),
            },
        });
    } catch (error) {
        return res.status(500).json(error.message);
    }
}


function parseDay(value) {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : '';
}

function dayStart(date, tzOffset) {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(Date.UTC(year, month - 1, day) + tzOffset * 60 * 1000);
}

function monthsInRange(from, to) {
    const [fromYear, fromMonth] = from.split('-').map(Number);
    const [toYear, toMonth] = to.split('-').map(Number);
    const months = [];
    let year = fromYear;
    let month = fromMonth;
    while (year < toYear || (year === toYear && month <= toMonth)) {
        months.push({ year, month });
        month += 1;
        if (month > 12) {
            month = 1;
            year += 1;
        }
    }
    return months;
}

function daysInMonthRange(year, month, from, to) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const [fromYear, fromMonth, fromDay] = from.split('-').map(Number);
    const [toYear, toMonth, toDay] = to.split('-').map(Number);
    const startDay = year === fromYear && month === fromMonth ? fromDay : 1;
    const endDay = year === toYear && month === toMonth ? toDay : lastDay;
    const days = [];
    for (let day = startDay; day <= endDay; day += 1) {
        days.push(day);
    }
    return days;
}

function monthLabel(year, month) {
    return new Date(Date.UTC(year, month - 1, 1)).toLocaleString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

const getSalesReport = async (req, res) => {
    try {
        const staff = await loadStaffById(req._user?._id);
        if (!staff || !hasPrivilege(staff, 'reports', 'view')) {
            return res.status(403).json({ message: 'You do not have privilege for this action.' });
        }

        const from = parseDay(req.query.from);
        const to = parseDay(req.query.to);
        if (!from || !to) {
            return res.status(400).json({ message: 'Choose a start date and an end date.' });
        }
        if (from > to) {
            return res.status(400).json({ message: 'The start date must be on or before the end date.' });
        }

        const tzOffset = Number.parseInt(req.query.tzOffset, 10);
        const offset = Number.isFinite(tzOffset) ? tzOffset : 0;
        const timezone = timezoneFromOffset(offset);
        const rangeStart = dayStart(from, offset);
        const rangeEnd = new Date(dayStart(to, offset).getTime() + 24 * 60 * 60 * 1000);
        const inRange = { createdAt: { $gte: rangeStart, $lt: rangeEnd } };
        const sold = { ...inRange, status: { $ne: 'cancelled' } };

        const [revenueAgg, monthlyAgg, dailyAgg, statusAgg, typeAgg, monthStatusAgg, monthTypeAgg] = await Promise.all([
            orderModels.aggregate([
                { $match: sold },
                { $group: { _id: null, revenue: { $sum: '$subtotal' }, orders: { $sum: 1 } } },
            ]),
            orderModels.aggregate([
                { $match: sold },
                {
                    $group: {
                        _id: {
                            year: { $year: { date: '$createdAt', timezone } },
                            month: { $month: { date: '$createdAt', timezone } },
                        },
                        revenue: { $sum: '$subtotal' },
                        orders: { $sum: 1 },
                    },
                },
            ]),
            orderModels.aggregate([
                { $match: sold },
                {
                    $group: {
                        _id: {
                            year: { $year: { date: '$createdAt', timezone } },
                            month: { $month: { date: '$createdAt', timezone } },
                            day: { $dayOfMonth: { date: '$createdAt', timezone } },
                        },
                        revenue: { $sum: '$subtotal' },
                        orders: { $sum: 1 },
                    },
                },
            ]),
            orderModels.aggregate([
                { $match: inRange },
                { $group: { _id: '$status', orders: { $sum: 1 } } },
            ]),
            orderModels.aggregate([
                { $match: inRange },
                { $group: { _id: '$orderType', orders: { $sum: 1 } } },
            ]),
            orderModels.aggregate([
                { $match: inRange },
                {
                    $group: {
                        _id: {
                            year: { $year: { date: '$createdAt', timezone } },
                            month: { $month: { date: '$createdAt', timezone } },
                            status: '$status',
                        },
                        orders: { $sum: 1 },
                    },
                },
            ]),
            orderModels.aggregate([
                { $match: inRange },
                {
                    $group: {
                        _id: {
                            year: { $year: { date: '$createdAt', timezone } },
                            month: { $month: { date: '$createdAt', timezone } },
                            orderType: '$orderType',
                        },
                        orders: { $sum: 1 },
                    },
                },
            ]),
        ]);

        const monthlyMap = new Map(monthlyAgg.map((row) => [`${row._id.year}-${row._id.month}`, row]));
        const dailyMap = new Map(dailyAgg.map((row) => [`${row._id.year}-${row._id.month}-${row._id.day}`, row]));
        const months = monthsInRange(from, to);
        const monthSales = months.map(({ year, month }) => {
            const row = monthlyMap.get(`${year}-${month}`);
            return {
                year,
                month,
                label: monthLabel(year, month),
                revenue: row?.revenue || 0,
                orders: row?.orders || 0,
            };
        });
        const monthCharts = months.map(({ year, month }) => {
            const row = monthlyMap.get(`${year}-${month}`);
            const dailySales = daysInMonthRange(year, month, from, to).map((day) => {
                const daily = dailyMap.get(`${year}-${month}-${day}`);
                return {
                    year,
                    month,
                    day,
                    label: String(day),
                    revenue: daily?.revenue || 0,
                    orders: daily?.orders || 0,
                };
            });
            return {
                year,
                month,
                label: monthLabel(year, month),
                revenue: row?.revenue || 0,
                orders: row?.orders || 0,
                dailySales,
                statusBreakdown: ORDER_STATUSES.map((status) => ({
                    status,
                    orders: monthStatusAgg.find((item) => item._id.year === year && item._id.month === month && item._id.status === status)?.orders || 0,
                })),
                typeBreakdown: ORDER_TYPES.map((orderType) => ({
                    orderType,
                    orders: monthTypeAgg.find((item) => item._id.year === year && item._id.month === month && item._id.orderType === orderType)?.orders || 0,
                })),
            };
        });

        return res.status(200).json({
            data: {
                from,
                to,
                revenue: revenueAgg[0]?.revenue || 0,
                orders: revenueAgg[0]?.orders || 0,
                monthSales,
                monthCharts,
                statusBreakdown: ORDER_STATUSES.map((status) => ({
                    status,
                    orders: statusAgg.find((row) => row._id === status)?.orders || 0,
                })),
                typeBreakdown: ORDER_TYPES.map((orderType) => ({
                    orderType,
                    orders: typeAgg.find((row) => row._id === orderType)?.orders || 0,
                })),
            },
        });
    } catch (error) {
        return res.status(500).json(error.message);
    }
}


module.exports = { addOrder, getOrders, getOrder, deleteOrder, updateOrderStatus, acceptDelivery, verifyDeliveryOtp, getSalesStats, getSalesReport }