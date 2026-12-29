const catagoryModels = require("../models/catagory.models");
const { publicUrl, readMediaUrls, rememberUploadedFiles, resolveMediaUrls, deleteUnusedMedia } = require("../services/media.service");

/**
 * @function isCatagoryExist to find already existed catagories
 * @param {*} params 
 * @returns if catagory exist true else false
 */


const isCatagoryExist = async (params) => {
    try {
        return await catagoryModels.findOne(params).exec()
    } catch (error) {
        console.log(error.message)
    }
}

const addCatagory = async (req, res) => {
    try {
        const { name, description } = req.body;
        const file = req.file
        let image;
        if (file) {
            await rememberUploadedFiles(file, req._user?._id, 'category');
            image = { name: file.originalname, url: publicUrl(file) };
        } else {
            const [mediaUrl] = await resolveMediaUrls(readMediaUrls(req.body));
            if (!mediaUrl) return res.status(400).json({ message: 'Add a photo from your computer or media.' });
            image = { name: req.body.mediaName || name, url: mediaUrl };
        }
        const catagory = await catagoryModels.create({
            name,
            description,
            image,
            isActive: true
        })
        return res.status(201).json({ data: { catagory } })
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message })
    }
}



const getCatagories = async (req, res) => {
    try {
        const result = await catagoryModels.aggregate([
            {
                $facet: {
                    catagories: [
                        // { $project: { password: 0, token: 0 } } // Excludes password field
                    ],
                    totalCount: [
                        { $count: "count" }
                    ]
                }
            }
        ]);
        return res.status(200).json({ data: { catagories: result[0].catagories, count: result[0].totalCount } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const getCatagory = async (req, res) => {
    try {
        const catagory = await catagoryModels.findById(req.params.id).exec()
        return res.status(200).json({ data: { catagory } })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}


const updateCatagory = async (req, res) => {
    try {
        const id = req.params.id;
        const existing = await catagoryModels.findById(id).exec();
        if (!existing) return res.status(404).json("Catagory not found.");
        const updates = {};
        if (typeof req.body.name === "string") updates.name = req.body.name;
        if (typeof req.body.description === "string") updates.description = req.body.description;
        if (req.body.isActive !== undefined) {
            updates.isActive = req.body.isActive === true || req.body.isActive === "true";
        }
        if (req.file) {
            await rememberUploadedFiles(req.file, req._user?._id, 'category');
            updates.image = { name: req.file.originalname, url: publicUrl(req.file) };
        } else {
            const [mediaUrl] = await resolveMediaUrls(readMediaUrls(req.body));
            if (mediaUrl) updates.image = { name: req.body.mediaName || existing.image?.name || existing.name, url: mediaUrl };
        }
        const updatedCatagory = await catagoryModels.findByIdAndUpdate(id, updates, { new: true }).exec();
        if (updates.image?.url && existing.image?.url && existing.image.url !== updates.image.url) {
            await deleteUnusedMedia([existing.image.url]);
        }
        return res.status(200).json({ data: { updatedCatagory } });
    } catch (error) {
        return res.status(error.status || 500).json({ message: error.message });
    }
}


const deleteCatagory = async (req, res) => {
    try {
        const catagory = await catagoryModels.findByIdAndDelete(req.params.id).exec();
        await deleteUnusedMedia(catagory?.image?.url ? [catagory.image.url] : []);
        return res.status(201).json({ msg: 'catagory deleted.' })
    } catch (error) {
        return res.status(500).json(error.message)
    }
}

module.exports = {
    addCatagory,
    getCatagories, getCatagory, updateCatagory, deleteCatagory
}