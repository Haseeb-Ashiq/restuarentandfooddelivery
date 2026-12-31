const mediaModels = require('../models/media.models');
const { canReadMedia, hasPrivilege } = require('../utils/privileges');
const { loadStaffById } = require('../services/privilege.service');
const {
  rememberUploadedFiles,
  syncHouseMedia,
  deleteStoredFile,
  detachMediaUrl,
} = require('../services/media.service');

async function houseMediaUser(req, res) {
  const staff = req._staff || await loadStaffById(req._user?._id);
  if (!staff || !canReadMedia(staff)) {
    res.status(403).json({ message: 'You do not have privilege for this action.' });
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
    const staff = req._staff || await loadStaffById(req._user?._id);
    if (!staff || !hasPrivilege(staff, 'media', 'create')) {
      return res.status(403).json({ message: 'You do not have privilege for this action.' });
    }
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
    const staff = req._staff || await loadStaffById(req._user?._id);
    if (!staff || !hasPrivilege(staff, 'media', 'delete')) {
      return res.status(403).json({ message: 'You do not have privilege for this action.' });
    }
    const media = await mediaModels.findById(req.params.id).exec();
    if (!media) return res.status(404).json({ message: 'Media not found.' });
    await detachMediaUrl(media.url);
    deleteStoredFile(media);
    await mediaModels.findByIdAndDelete(media._id).exec();
    return res.status(200).json({ data: { media } });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { getMedia, uploadMedia, deleteMedia };
