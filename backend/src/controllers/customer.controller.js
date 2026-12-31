const customerModels = require("../models/customer.models");
const customerMessageModels = require("../models/customerMessage.models");
const bcrypt = require('bcryptjs');
const { JwtSign } = require("../utils/util");
const { emitMessageEvent } = require("../utils/socket");
const { enqueueWelcomeEmail } = require("../queues/email.queue");
const { hasPrivilege } = require("../utils/privileges");
const { loadStaffById } = require("../services/privilege.service");

async function houseStaff(req, res) {
    const staff = req._staff || await loadStaffById(req._user?._id);
    if (!staff || !hasPrivilege(staff, 'messages', 'view')) {
        res.status(403).json({ message: 'You do not have privilege for this action.' });
        return null;
    }
    return staff;
}
const isUserExist=async (params)=>{
    try {
        return await customerModels.findOne(params).exec()
    } catch (error) {
        console.log(error.message)
    }
}



const register = async (req, res) => {
    try {
        const { name, email, password, role, phone } = req.body;
        const hashpassword = await bcrypt.hash(password, 10);
        const user = await customerModels.create({
            name,
            email,
            password: hashpassword,
            phone,
            isActive: false
        })
        try {
            await enqueueWelcomeEmail(user);
        } catch (queueError) {
            console.error('Welcome email queue failed:', queueError.message);
        }
        return res.status(201).json({ data: { user } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        let isPasswordMatched;
        const user = await isUserExist({ email });
        if (!user) throw new Error('Email not valid.')
        isPasswordMatched = await bcrypt.compare(password, user.password)
        if (!isPasswordMatched) throw new Error('Password not correct.')
        const token = await JwtSign({ _id: user._id, email: user.email }, { expiresIn: '1h' })
        res.cookie('customer-token', token, {
            httpOnly: true,
            maxAge: 60 * 60,
            secure: false
        })
        user.token = token;
        await user.save()
        return res.status(200).json({ data: { user, auth: true } })


    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const getCustomers = async (req, res) => {
    try {
        const result = await customerModels.aggregate([
            {
                $facet: {
                    users: [
                        { $project: { password: 0, token: 0 } } // Excludes password field
                    ],
                    totalCount: [
                        { $count: "count" }
                    ]
                }
            }
        ]);
        return res.status(200).json({ data: { customers: result[0].users, count: result[0].totalCount } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const getStaffCustomer = async (req, res) => {
    try {
        const staff = req._staff || await loadStaffById(req._user?._id);
        if (!staff || !hasPrivilege(staff, 'guests', 'view')) {
            return res.status(403).json({ message: 'You do not have privilege for this action.' })
        }
        const customer = await customerModels.findById(req.params.id).select('-password -token').exec()
        if (!customer) return res.status(404).json({ message: 'Guest not found.' })
        return res.status(200).json({ data: { customer } })
    } catch (error) {
        return res.status(500).json({ message: error.message })
    }
}

const getCustomer = async (req, res) => {
    try {
        if (req._customer && String(req._customer._id) !== String(req.params.id)) {
            return res.status(403).json({ message: 'You can only open your own guest profile.' })
        }
        const customer = await customerModels.findById(req.params.id).select('-password -token').exec()
        if (!customer) return res.status(404).json({ message: 'Guest not found.' })
        return res.status(200).json({ data: { customer } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const updateCustomer = async (req, res) => {
    try {
        const id = req.params.id;
        if (req._customer && String(req._customer._id) !== String(id)) {
            return res.status(403).json({ message: 'You can only update your own guest profile.' })
        }
        const existing = await customerModels.findById(id).exec();
        if (!existing) return res.status(404).json({ message: "Guest not found." })
        const updates = {};
        if (typeof req.body.name === "string" && req.body.name.trim()) updates.name = req.body.name.trim();
        if (typeof req.body.phone === "string" && req.body.phone.trim()) updates.phone = req.body.phone.trim();
        if (typeof req.body.email === "string") updates.email = req.body.email.trim();
        if (typeof req.body.notes === "string") updates.notes = req.body.notes;
        if (req.file) {
            updates.image = { name: req.file.originalname, url: `localhost:5000/public/${req.file.filename}` };
        }
        const updatedCustomer = await customerModels.findByIdAndUpdate(id, updates, { new: true }).select('-password -token').exec();
        return res.status(200).json({ data: { updatedCustomer } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const deleteCustomer = async (req, res) => {
    try {
        await customerModels.findByIdAndDelete(req.params.id).exec();
        return res.status(201).json({ msg: 'customer deleted.' })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const getCustomerMessages = async (req, res) => {
    try {
        const messages = await customerMessageModels.find({ customer: req._customer._id }).sort({ createdAt: 1 }).exec();
        return res.status(200).json({ data: { messages } })
    } catch (error) {
        return res.status(500).json({ message: error.message })
    }
}

const addCustomerMessage = async (req, res) => {
    try {
        const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
        if (!body) return res.status(400).json({ message: 'Write a message before sending.' })
        const message = await customerMessageModels.create({
            customer: req._customer._id,
            body,
            from: 'guest',
        })
        await emitMessageEvent(message);
        return res.status(201).json({ data: { message } })
    } catch (error) {
        return res.status(500).json({ message: error.message })
    }
}

const getStaffMessageThreads = async (req, res) => {
    try {
        const staff = await houseStaff(req, res);
        if (!staff) return;
        const threads = await customerMessageModels.aggregate([
            { $sort: { createdAt: 1 } },
            {
                $group: {
                    _id: '$customer',
                    lastMessage: { $last: '$body' },
                    lastFrom: { $last: '$from' },
                    lastAt: { $last: '$createdAt' },
                    count: { $sum: 1 },
                },
            },
            { $sort: { lastAt: -1 } },
            {
                $lookup: {
                    from: 'customers',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'guest',
                },
            },
            { $unwind: { path: '$guest', preserveNullAndEmptyArrays: true } },
            {
                $project: {
                    customerId: '$_id',
                    lastMessage: 1,
                    lastFrom: 1,
                    lastAt: 1,
                    count: 1,
                    name: '$guest.name',
                    email: '$guest.email',
                    phone: '$guest.phone',
                    image: '$guest.image',
                },
            },
        ]);
        return res.status(200).json({ data: { threads } })
    } catch (error) {
        return res.status(500).json({ message: error.message })
    }
}

const getStaffCustomerMessages = async (req, res) => {
    try {
        const staff = await houseStaff(req, res);
        if (!staff) return;
        const customer = await customerModels.findById(req.params.customerId).select('-password -token').exec();
        if (!customer) return res.status(404).json({ message: 'Guest not found.' })
        const messages = await customerMessageModels.find({ customer: customer._id }).sort({ createdAt: 1 }).exec();
        return res.status(200).json({ data: { customer, messages } })
    } catch (error) {
        return res.status(500).json({ message: error.message })
    }
}

const replyStaffCustomerMessage = async (req, res) => {
    try {
        const staff = await houseStaff(req, res);
        if (!staff) return;
        if (!hasPrivilege(staff, 'messages', 'create')) {
            return res.status(403).json({ message: 'You do not have privilege for this action.' });
        }
        const body = typeof req.body.body === 'string' ? req.body.body.trim() : '';
        if (!body) return res.status(400).json({ message: 'Write a reply before sending.' })
        const customer = await customerModels.findById(req.params.customerId).select('_id').exec();
        if (!customer) return res.status(404).json({ message: 'Guest not found.' })
        const message = await customerMessageModels.create({
            customer: customer._id,
            body,
            from: 'house',
            staff: staff._id,
            staffName: staff.name,
            staffRole: staff.role,
        })
        await emitMessageEvent(message);
        return res.status(201).json({ data: { message } })
    } catch (error) {
        return res.status(500).json({ message: error.message })
    }
}

module.exports = { register, getCustomers, getCustomer, getStaffCustomer, updateCustomer, deleteCustomer, login, getCustomerMessages, addCustomerMessage, getStaffMessageThreads, getStaffCustomerMessages, replyStaffCustomerMessage }
