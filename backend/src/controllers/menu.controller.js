const menuModels = require("../models/menu.models");
const { publicUrl, readMediaUrls, rememberUploadedFiles, resolveMediaUrls, deleteUnusedMedia } = require("../services/media.service");
const { parseDiscount, parseDurationMinutes, discountWindow, discountRange } = require("../services/menuPrice");

/**
 * @function isMenuExist to find already existed menu
 * @param {*} params 
 * @returns if menu exist true else false
 */


const isMenuExist = async (params) => {
    try {
        return await menuModels.findOne(params).exec()
    } catch (error) {
        console.log(error.message)
    }
}

const addMenu = async (req, res) => {
    try {
        const { name, description, catagory, price } = req.body;
        const files = req.files || [];
        await rememberUploadedFiles(files, req._user?._id, 'menu');
        const mediaUrls = await resolveMediaUrls(readMediaUrls(req.body));
        const images = [...files.map((file) => publicUrl(file)), ...mediaUrls];
        if (!images.length) return res.status(400).json({ message: 'Add at least one photo from your computer or media.' });
        const discount = parseDiscount(req.body.discount);
        const window =
            req.body.discountStartsAt || req.body.discountEndsAt
                ? discountRange(discount, req.body.discountStartsAt, req.body.discountEndsAt)
                : discountWindow(discount, parseDurationMinutes(req.body.discountDurationMinutes));
        const menu = await menuModels.create({
            name,
            category: catagory,
            description,
            price,
            ...window,
            images
        })
        return res.status(201).json({ data: { menu } })
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message })
    }
}



const getMenues = async (req, res) => {
    try {
        const result = await menuModels.aggregate([
            {
                $facet: {
                    menues: [
                        // { $project: { password: 0, token: 0 } } // Excludes password field
                    ],
                    totalCount: [
                        { $count: "count" }
                    ]
                }
            }
        ]);
        return res.status(200).json({ data: { menues: result[0].menues, count: result[0].totalCount } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const getMenu = async (req, res) => {
    try {
        const menu = await menuModels.findById(req.params.id).exec()
        return res.status(200).json({ data: { menu } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const updateMenu = async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await menuModels.findById(id).exec();
        if (!existing) return res.status(404).json("Menu not found.");
        const updates = {};
        if (typeof req.body.name === "string") updates.name = req.body.name;
        if (typeof req.body.description === "string") updates.description = req.body.description;
        if (req.body.price !== undefined) updates.price = Number(req.body.price);
        if (
            req.body.discount !== undefined ||
            req.body.discountDurationMinutes !== undefined ||
            req.body.discountStartsAt !== undefined ||
            req.body.discountEndsAt !== undefined
        ) {
            const discount = parseDiscount(req.body.discount !== undefined ? req.body.discount : existing.discount);
            if (discount <= 0) {
                Object.assign(updates, discountRange(0));
            } else if (req.body.discountStartsAt !== undefined || req.body.discountEndsAt !== undefined) {
                Object.assign(
                    updates,
                    discountRange(
                        discount,
                        req.body.discountStartsAt !== undefined ? req.body.discountStartsAt : existing.discountStartsAt,
                        req.body.discountEndsAt !== undefined ? req.body.discountEndsAt : existing.discountEndsAt,
                        existing,
                    ),
                );
            } else {
                const duration = parseDurationMinutes(
                    req.body.discountDurationMinutes !== undefined
                        ? req.body.discountDurationMinutes
                        : existing.discountDurationMinutes,
                );
                Object.assign(updates, discountWindow(discount, duration, existing));
            }
        }
        const category = req.body.category || req.body.catagory;
        if (category) updates.category = category;
        if (req.body.isAvailable !== undefined) {
            updates.isAvailable = req.body.isAvailable === true || req.body.isAvailable === "true";
        }
        if (req.body.isFeatured !== undefined) {
            updates.isFeatured = req.body.isFeatured === true || req.body.isFeatured === "true";
        }
        const files = req.files || [];
        const mediaUrls = await resolveMediaUrls(readMediaUrls(req.body));
        if (files.length || mediaUrls.length) {
            await rememberUploadedFiles(files, req._user?._id, 'menu');
            updates.images = [...files.map((file) => publicUrl(file)), ...mediaUrls];
        }
        const updatedMenu = await menuModels.findByIdAndUpdate(id, updates, { new: true }).exec();
        if (updates.images) {
            const replaced = (existing.images || []).filter((url) => !updates.images.includes(url));
            await deleteUnusedMedia(replaced);
        }
        return res.status(200).json({ data: { updatedMenu } });
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message });
    }
}


const deleteMenu = async (req, res) => {
    try {
        const menu = await menuModels.findByIdAndDelete(req.params.id).exec();
        await deleteUnusedMedia(menu?.images || []);
        return res.status(201).json({ msg: 'menu deleted.' })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

const reviewByCustomer = async (req, res) => {
    try {
        const { id } = req.params;
        const { review, rating, customerId } = req.body;
        const updatedMenu = await menuModels.findByIdAndUpdate(
            id,
            { $push: { review: { review, rating: rating == null ? '' : String(rating), customer: customerId } } },
            { new: true },
        ).exec();
        return res.status(201).json({ success: true, updatedMenu })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

module.exports = {
    addMenu,
    getMenues,
    getMenu, 
    updateMenu, 
    deleteMenu,
    reviewByCustomer
}