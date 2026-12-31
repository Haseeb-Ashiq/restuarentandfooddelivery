const userModels = require("../models/user.models");
const bcrypt = require('bcryptjs');
const { JwtSign } = require("../utils/util");
const { hasPrivilege, publicUser } = require("../utils/privileges");
const {
    attachPrivileges,
    deleteUserPrivileges,
    ensureUserPrivileges,
    loadStaffById,
    saveUserPrivileges,
} = require("../services/privilege.service");

const isUserExist = async (params) => {
    try {
        return await userModels.findOne(params).exec()
    } catch (error) {
        console.log(error.message)
    }
}

const register = async (req, res) => {
    try {
        const { name, email, password, role, phone } = req.body;
        const hashpassword = await bcrypt.hash(password, 10);
        const file = req.file
        const user = await userModels.create({
            name,
            email,
            password: hashpassword,
            role,
            phone,
            image: file ? { name: file.originalname, url: `localhost:5000/public/${file.filename}` } : undefined,
            isActive: false
        })
        await ensureUserPrivileges(user);
        await attachPrivileges(user);
        return res.status(201).json({ data: { user: publicUser(user) } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const login = async (req, res) => {
    try {
        const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
        const password = typeof req.body.password === 'string' ? req.body.password : '';
        const user = await isUserExist({ email });
        if (!user) return res.status(401).json('Email not valid.')
        const isPasswordMatched = await bcrypt.compare(password, user.password)
        if (!isPasswordMatched) return res.status(401).json('Password not correct.')
        const token = await JwtSign({ _id: user._id, email: user.email }, { expiresIn: '1h' })
        if (!token) return res.status(500).json('Could not create a staff session.')
        res.cookie('user-token', token, {
            httpOnly: true,
            maxAge: 60 * 60 * 1000,
            secure: false,
            sameSite: 'lax'
        })
        user.token = token;
        await user.save()
        await attachPrivileges(user);
        const safeUser = publicUser(user)
        safeUser.token = token
        return res.status(200).json({ data: { user: safeUser, auth: true } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const getUsers = async (req, res) => {
    try {
        const result = await userModels.aggregate([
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
        const users = [];
        for (const user of result[0].users || []) {
            await attachPrivileges(user);
            users.push(publicUser(user));
        }
        return res.status(200).json({ data: { users, count: result[0].totalCount } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const getUser = async (req, res) => {
    try {
        const user = await userModels.findById(req.params.id).select('-password -token').exec()
        if (!user) return res.status(404).json('User not found.')
        await attachPrivileges(user);
        return res.status(200).json({ data: { user: publicUser(user) } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const updateUser = async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await userModels.findById(id).exec();
        if (!existing) return res.status(404).json("User not found.");
        const updates = {};
        if (typeof req.body.name === "string") updates.name = req.body.name;
        if (typeof req.body.phone === "string") updates.phone = req.body.phone;
        if (typeof req.body.role === "string") updates.role = req.body.role;
        if (typeof req.body.email === "string") updates.email = req.body.email;
        if (req.body.isActive !== undefined) {
            updates.isActive = req.body.isActive === true || req.body.isActive === "true";
        }
        if (req.file) {
            updates.image = { name: req.file.originalname, url: `localhost:5000/public/${req.file.filename}` };
        }
        const updatedUser = await userModels.findByIdAndUpdate(id, updates, { new: true }).select("-password -token").exec();
        await attachPrivileges(updatedUser);
        return res.status(200).json({ data: { updatedUser: publicUser(updatedUser) } });
    } catch (error) {
        return res.status(500).json(error.message);
    }
}


const deleteUser = async (req, res) => {
    try {
        await deleteUserPrivileges(req.params.id);
        await userModels.findByIdAndDelete(req.params.id).exec();
        return res.status(201).json({ msg: 'user deleted.' })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const updatePrivileges = async (req, res) => {
    try {
        const actor = await loadStaffById(req._user?._id);
        if (!actor || !hasPrivilege(actor, 'settings', 'edit')) {
            return res.status(403).json({ message: 'You do not have privilege for this action.' });
        }
        const user = await userModels.findById(req.params.id).exec();
        if (!user) return res.status(404).json({ message: 'User not found.' });
        if (user.role === 'customer') {
            return res.status(400).json({ message: 'Privileges apply to staff only.' });
        }
        if (user.role === 'admin') {
            return res.status(400).json({ message: 'Admin always keeps full access.' });
        }
        await saveUserPrivileges(user, req.body?.privileges || req.body);
        return res.status(200).json({ data: { user: publicUser(user) } });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
}

module.exports = { register, getUsers, getUser, updateUser, deleteUser, login, updatePrivileges }
