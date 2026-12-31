const designModels = require('../models/design.models');
const { hasPrivilege } = require('../utils/privileges');
const { loadStaffById } = require('../services/privilege.service');
const { rememberUploadedFiles, deleteUnusedMedia } = require('../services/media.service');

async function houseDesigner(req, res) {
    const staff = req._staff || await loadStaffById(req._user?._id);
    if (!staff || !hasPrivilege(staff, 'designs', 'view')) {
        res.status(403).json({ message: 'You do not have privilege for this action.' });
        return null;
    }
    return staff;
}

function previewUrl(file) {
    return file ? `localhost:5000/public/${file.filename}` : undefined;
}

const getDesigns = async (req, res) => {
    try {
        if (!(await houseDesigner(req, res))) return;
        const designs = await designModels.find().sort({ updatedAt: -1 }).exec();
        return res.status(200).json({ data: { designs } });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const getDesign = async (req, res) => {
    try {
        if (!(await houseDesigner(req, res))) return;
        const design = await designModels.findById(req.params.id).exec();
        if (!design) return res.status(404).json({ message: 'Design not found.' });
        return res.status(200).json({ data: { design } });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const addDesign = async (req, res) => {
    try {
        const staff = await houseDesigner(req, res);
        if (!staff) return;
        const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
        const kind = req.body.kind === 'offer' ? 'offer' : 'menu';
        const width = Number(req.body.width);
        const height = Number(req.body.height);
        const canvasJson = typeof req.body.canvasJson === 'string' ? req.body.canvasJson : '';
        if (!name || !canvasJson || !width || !height) {
            return res.status(400).json({ message: 'Name, size, and canvas data are required.' });
        }
        if (req.file) await rememberUploadedFiles(req.file, staff._id, 'design');
        const design = await designModels.create({
            name,
            kind,
            width,
            height,
            canvasJson,
            preview: previewUrl(req.file),
            createdBy: staff._id,
        });
        return res.status(201).json({ data: { design } });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const updateDesign = async (req, res) => {
    try {
        if (!(await houseDesigner(req, res))) return;
        const existing = await designModels.findById(req.params.id).exec();
        if (!existing) return res.status(404).json({ message: 'Design not found.' });
        const updates = {};
        if (typeof req.body.name === 'string' && req.body.name.trim()) updates.name = req.body.name.trim();
        if (req.body.kind === 'menu' || req.body.kind === 'offer') updates.kind = req.body.kind;
        if (req.body.width) updates.width = Number(req.body.width);
        if (req.body.height) updates.height = Number(req.body.height);
        if (typeof req.body.canvasJson === 'string' && req.body.canvasJson) updates.canvasJson = req.body.canvasJson;
        if (req.file) {
            await rememberUploadedFiles(req.file, req._user?._id, 'design');
            updates.preview = previewUrl(req.file);
        }
        const design = await designModels.findByIdAndUpdate(req.params.id, updates, { new: true }).exec();
        if (updates.preview && existing.preview && existing.preview !== updates.preview) {
            await deleteUnusedMedia([existing.preview]);
        }
        return res.status(200).json({ data: { design } });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const deleteDesign = async (req, res) => {
    try {
        if (!(await houseDesigner(req, res))) return;
        const design = await designModels.findByIdAndDelete(req.params.id).exec();
        if (!design) return res.status(404).json({ message: 'Design not found.' });
        await deleteUnusedMedia(design.preview ? [design.preview] : []);
        return res.status(200).json({ data: { deleted: true } });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = { getDesigns, getDesign, addDesign, updateDesign, deleteDesign };
