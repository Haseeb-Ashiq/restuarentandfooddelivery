const fs = require('fs');
const path = require('path');
const mediaModels = require('../models/media.models');
const userModels = require('../models/user.models');
const {
  rememberUploadedFiles,
  syncHouseMedia,
  mediaInUse,
} = require('../services/media.service');

async function houseMediaUser(req, res) {
  const staff = await userModels.findById(req._user?._id).select('role').exec();
  if (!staff || (staff.role !== 'admin' && staff.role !== 'manager')) {
    res.status(403).json({ message: 'Only admin and manager can use media.' });
    return null;
  }
  return staff;
}

const getMedia = async (req, res) => {
  try {
    if (!(await houseMediaUser(req, res))) return;
    await syncHouseMedia();
    const media = await mediaModels.find().sort({ createdAt: -1 }).exec();
    return res.status(200).json({ data: { media } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const uploadMedia = async (req, res) => {
  try {
    const staff = await houseMediaUser(req, res);
    if (!staff) return;
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ message: 'Choose at least one image to upload.' });
    const media = await rememberUploadedFiles(files, staff._id, 'upload');
    return res.status(201).json({ data: { media } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

const deleteMedia = async (req, res) => {
  try {
    if (!(await houseMediaUser(req, res))) return;
    const media = await mediaModels.findById(req.params.id).exec();
    if (!media) return res.status(404).json({ message: 'Media not found.' });
    if (await mediaInUse(media.url)) {
      return res.status(409).json({ message: 'That image is still used by a dish, category, or design.' });
    }
    if (media.filename) {
      const filePath = path.join(__dirname, '../uploads', media.filename);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await mediaModels.findByIdAndDelete(media._id).exec();
    return res.status(200).json({ data: { media } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { getMedia, uploadMedia, deleteMedia };
