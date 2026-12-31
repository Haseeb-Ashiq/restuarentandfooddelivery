const userModels = require('../models/user.models');
const privilegeModels = require('../models/privilege.models');
const {
  defaultPrivileges,
  fromSchemaPrivileges,
  toSchemaPrivileges,
} = require('../utils/privileges');

function isStaffRole(role) {
  return Boolean(role) && role !== 'customer';
}

async function readLegacyPrivileges(userId) {
  const raw = await userModels.collection.findOne(
    { _id: userId },
    { projection: { privileges: 1, role: 1 } },
  );
  return raw?.privileges;
}

async function savePrivilegeDoc(user, raw) {
  const schemaPrivileges = toSchemaPrivileges(raw, user.role);
  return privilegeModels.findOneAndUpdate(
    { user: user._id },
    { user: user._id, ...schemaPrivileges },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  ).exec();
}

async function getPrivilegeDoc(user) {
  if (!user?._id || !isStaffRole(user.role)) return null;
  let doc = await privilegeModels.findOne({ user: user._id }).exec();
  if (doc) return doc;
  const legacy = user.privileges || await readLegacyPrivileges(user._id);
  const source = legacy && typeof legacy === 'object' ? legacy : defaultPrivileges(user.role);
  doc = await savePrivilegeDoc(user, source);
  if (legacy) {
    await userModels.collection.updateOne({ _id: user._id }, { $unset: { privileges: 1 } });
  }
  return doc;
}

async function attachPrivileges(user) {
  if (!user) return null;
  if (user.role === 'admin') {
    user.privileges = defaultPrivileges('admin');
    return user;
  }
  if (!isStaffRole(user.role)) {
    user.privileges = defaultPrivileges();
    return user;
  }
  const doc = await getPrivilegeDoc(user);
  user.privileges = fromSchemaPrivileges(doc, user.role);
  return user;
}

async function loadStaffById(id) {
  if (!id) return null;
  const user = await userModels.findById(id).exec();
  return attachPrivileges(user);
}

async function saveUserPrivileges(user, raw) {
  const doc = await savePrivilegeDoc(user, raw);
  user.privileges = fromSchemaPrivileges(doc, user.role);
  await userModels.collection.updateOne({ _id: user._id }, { $unset: { privileges: 1 } });
  return user;
}

async function ensureUserPrivileges(user) {
  if (!user || !isStaffRole(user.role)) return null;
  return getPrivilegeDoc(user);
}

async function deleteUserPrivileges(userId) {
  if (!userId) return;
  await privilegeModels.deleteOne({ user: userId }).exec();
}

async function migratePrivileges() {
  const users = await userModels.find({ role: { $ne: 'customer' } }).exec();
  for (const user of users) {
    await getPrivilegeDoc(user);
  }
  await userModels.collection.updateMany(
    { privileges: { $exists: true } },
    { $unset: { privileges: 1 } },
  );
}

module.exports = {
  attachPrivileges,
  loadStaffById,
  saveUserPrivileges,
  ensureUserPrivileges,
  deleteUserPrivileges,
  migratePrivileges,
};
