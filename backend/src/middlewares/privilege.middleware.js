const { loadStaffById } = require('../services/privilege.service');
const { canReadMedia, hasPrivilege } = require('../utils/privileges');

async function loadStaff(req) {
  if (!req._user?._id) return null;
  return loadStaffById(req._user._id);
}

function requirePrivilege(module, action) {
  return async (req, res, next) => {
    try {
      const staff = await loadStaff(req);
      if (!staff || !hasPrivilege(staff, module, action)) {
        return res.status(403).json({ message: 'You do not have privilege for this action.' });
      }
      req._staff = staff;
      next();
    } catch (error) {
      return res.status(500).json({ message: error.message });
    }
  };
}

function requireMediaRead(req, res, next) {
  loadStaff(req)
    .then((staff) => {
      if (!staff || !canReadMedia(staff)) {
        return res.status(403).json({ message: 'You do not have privilege for this action.' });
      }
      req._staff = staff;
      next();
    })
    .catch((error) => res.status(500).json({ message: error.message }));
}

module.exports = { requirePrivilege, requireMediaRead };
