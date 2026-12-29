const fs = require('fs');
const path = require('path');
const mediaModels = require('../models/media.models');
const menuModels = require('../models/menu.models');
const catagoryModels = require('../models/catagory.models');
const designModels = require('../models/design.models');

const uploadsDir = path.join(__dirname, '../uploads');

function publicUrl(file) {
  return `localhost:5000/public/${file.filename}`;
}

function filenameFromMedia(media) {
  if (media?.filename) return path.basename(media.filename);
  const url = String(media?.url || media || '');
  const marker = '/public/';
  const index = url.indexOf(marker);
  if (index === -1) return '';
  return path.basename(decodeURIComponent(url.slice(index + marker.length).split('?')[0]));
}

function deleteStoredFile(media) {
  const filename = filenameFromMedia(media);
  if (!filename || filename === '.' || filename === '..') return;
  const filePath = path.join(uploadsDir, filename);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
}

async function detachMediaUrl(url) {
  if (!url) return;
  await Promise.all([
    menuModels.updateMany({ images: url }, { $pull: { images: url } }).exec(),
    catagoryModels.updateMany({ 'image.url': url }, { $set: { image: { name: '', url: '' } } }).exec(),
    designModels.updateMany({ preview: url }, { $unset: { preview: 1 } }).exec(),
  ]);
}

async function deleteUnusedMedia(urls) {
  const unique = [...new Set((urls || []).filter(Boolean))];
  for (const url of unique) {
    if (await mediaInUse(url)) continue;
    deleteStoredFile(url);
    await mediaModels.deleteOne({ url }).exec();
  }
}

function readMediaUrls(body = {}) {
  const raw = body.mediaUrls ?? body.mediaUrl ?? body.images;
  const values = Array.isArray(raw) ? raw : typeof raw === 'string' && raw.trim() ? [raw] : [];
  return [...new Set(values.map((value) => String(value).trim()).filter(Boolean))];
}

async function rememberMedia({ name, url, filename, mimeType, source, uploadedBy }) {
  if (!url) return null;
  return mediaModels.findOneAndUpdate(
    { url },
    {
      $setOnInsert: {
        name: name || filename || 'House photo',
        url,
        filename,
        mimeType,
        source: source || 'upload',
        uploadedBy,
      },
    },
    { upsert: true, returnDocument: 'after' },
  ).exec();
}

async function rememberUploadedFiles(files, uploadedBy, source = 'upload') {
  const list = Array.isArray(files) ? files : files ? [files] : [];
  const saved = [];
  for (const file of list) {
    const media = await rememberMedia({
      name: file.originalname,
      url: publicUrl(file),
      filename: file.filename,
      mimeType: file.mimetype,
      source,
      uploadedBy,
    });
    if (media) saved.push(media);
  }
  return saved;
}

async function resolveMediaUrls(urls) {
  if (!urls.length) return [];
  const found = await mediaModels.find({ url: { $in: urls } }).select('url').exec();
  const allowed = new Set(found.map((item) => item.url));
  const missing = urls.filter((url) => !allowed.has(url));
  if (missing.length) {
    const error = new Error('Choose images from the media library.');
    error.status = 400;
    throw error;
  }
  return urls;
}

async function syncHouseMedia() {
  const [menus, categories, designs] = await Promise.all([
    menuModels.find().select('name images').exec(),
    catagoryModels.find().select('name image').exec(),
    designModels.find().select('name preview').exec(),
  ]);

  for (const menu of menus) {
    for (const url of menu.images || []) {
      await rememberMedia({ name: menu.name, url, filename: filenameFromMedia(url), source: 'menu' });
    }
  }
  for (const category of categories) {
    if (category.image?.url) {
      await rememberMedia({
        name: category.image.name || category.name,
        url: category.image.url,
        filename: filenameFromMedia(category.image.url),
        source: 'category',
      });
    }
  }
  for (const design of designs) {
    if (design.preview) {
      await rememberMedia({
        name: design.name,
        url: design.preview,
        filename: filenameFromMedia(design.preview),
        source: 'design',
      });
    }
  }
}

async function mediaInUse(url) {
  const [menu, category, design] = await Promise.all([
    menuModels.exists({ images: url }),
    catagoryModels.exists({ 'image.url': url }),
    designModels.exists({ preview: url }),
  ]);
  return Boolean(menu || category || design);
}

module.exports = {
  publicUrl,
  readMediaUrls,
  rememberMedia,
  rememberUploadedFiles,
  resolveMediaUrls,
  syncHouseMedia,
  mediaInUse,
  filenameFromMedia,
  deleteStoredFile,
  detachMediaUrl,
  deleteUnusedMedia,
};
