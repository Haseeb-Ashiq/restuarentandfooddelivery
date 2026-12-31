const MODULES = [
  'dashboard',
  'ticket',
  'categories',
  'menu',
  'media',
  'designs',
  'tables',
  'orders',
  'guests',
  'team',
  'messages',
  'reports',
  'settings',
];

const SCHEMA_MODULES = [
  'dashboard',
  'newticket',
  'categories',
  'menu',
  'media',
  'designs',
  'tables',
  'orders',
  'guests',
  'team',
  'message',
  'reports',
  'settings',
];

const ACTIONS = ['view', 'create', 'edit', 'delete'];

const APP_TO_SCHEMA = {
  dashboard: 'dashboard',
  ticket: 'newticket',
  newticket: 'newticket',
  categories: 'categories',
  menu: 'menu',
  media: 'media',
  designs: 'designs',
  tables: 'tables',
  orders: 'orders',
  guests: 'guests',
  team: 'team',
  messages: 'message',
  message: 'message',
  reports: 'reports',
  settings: 'settings',
};

const SCHEMA_TO_APP = {
  dashboard: 'dashboard',
  newticket: 'ticket',
  categories: 'categories',
  menu: 'menu',
  media: 'media',
  designs: 'designs',
  tables: 'tables',
  orders: 'orders',
  guests: 'guests',
  team: 'team',
  message: 'messages',
  reports: 'reports',
  settings: 'settings',
};

function emptyModule() {
  return { view: false, create: false, edit: false, delete: false };
}

function allAccess() {
  const next = {};
  for (const module of MODULES) {
    next[module] = { view: true, create: true, edit: true, delete: true };
  }
  return next;
}

function defaultPrivileges(role) {
  if (role === 'admin') return allAccess();
  const next = {};
  for (const module of MODULES) {
    const flags = emptyModule();
    if (role === 'manager') {
      flags.view = module !== 'reports';
      flags.create = flags.view && module !== 'dashboard';
      flags.edit = flags.create;
      flags.delete = flags.create && module !== 'settings';
    } else if (role === 'waiter') {
      flags.view = ['dashboard', 'ticket', 'tables', 'orders', 'guests'].includes(module);
      flags.create = module === 'ticket' || module === 'orders';
      flags.edit = module === 'orders' || module === 'tables';
    } else if (role === 'cashier') {
      flags.view = ['dashboard', 'ticket', 'orders', 'guests'].includes(module);
      flags.create = module === 'ticket' || module === 'orders';
      flags.edit = module === 'orders';
    } else if (role === 'deliveryboy') {
      flags.view = module === 'dashboard' || module === 'orders';
      flags.edit = module === 'orders';
    }
    next[module] = flags;
  }
  return next;
}

function asBool(value) {
  return value === true || value === 'true';
}

function moduleFlags(source, module) {
  if (!source || typeof source !== 'object') return {};
  const schemaKey = APP_TO_SCHEMA[module] || module;
  const incoming = source[module] || source[schemaKey] || source[SCHEMA_TO_APP[module]];
  return incoming && typeof incoming === 'object' ? incoming : {};
}

function normalizePrivileges(raw, role) {
  const fallback = defaultPrivileges(role);
  const source = raw && typeof raw === 'object' ? raw : {};
  const next = {};
  for (const module of MODULES) {
    const incoming = moduleFlags(source, module);
    const flags = { ...fallback[module] };
    for (const action of ACTIONS) {
      if (incoming[action] !== undefined) flags[action] = asBool(incoming[action]);
    }
    if (flags.create || flags.edit || flags.delete) flags.view = true;
    next[module] = flags;
  }
  return next;
}

function toSchemaPrivileges(raw, role) {
  const appPrivileges = normalizePrivileges(raw, role);
  const next = {};
  for (const module of MODULES) {
    next[APP_TO_SCHEMA[module]] = { ...appPrivileges[module] };
  }
  return next;
}

function fromSchemaPrivileges(doc, role) {
  if (!doc) return defaultPrivileges(role);
  const payload = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  return normalizePrivileges(payload, role);
}

function resolvePrivileges(user) {
  if (!user) return defaultPrivileges();
  if (user.role === 'admin') return allAccess();
  return normalizePrivileges(user.privileges, user.role);
}

function schemaModule(module) {
  return APP_TO_SCHEMA[module] || module;
}

function hasPrivilege(user, module, action) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const privileges = resolvePrivileges(user);
  const appModule = SCHEMA_TO_APP[module] || module;
  return Boolean(privileges[appModule]?.[action]);
}

function canReadMedia(user) {
  return (
    hasPrivilege(user, 'media', 'view') ||
    hasPrivilege(user, 'menu', 'create') ||
    hasPrivilege(user, 'menu', 'edit') ||
    hasPrivilege(user, 'categories', 'create') ||
    hasPrivilege(user, 'categories', 'edit') ||
    hasPrivilege(user, 'designs', 'create') ||
    hasPrivilege(user, 'designs', 'edit') ||
    hasPrivilege(user, 'settings', 'edit')
  );
}

function publicUser(user) {
  const payload = typeof user.toObject === 'function' ? user.toObject() : { ...user };
  delete payload.password;
  delete payload.token;
  payload.privileges = resolvePrivileges({
    role: user.role || payload.role,
    privileges: user.privileges || payload.privileges,
  });
  return payload;
}

module.exports = {
  MODULES,
  SCHEMA_MODULES,
  ACTIONS,
  APP_TO_SCHEMA,
  SCHEMA_TO_APP,
  defaultPrivileges,
  normalizePrivileges,
  toSchemaPrivileges,
  fromSchemaPrivileges,
  resolvePrivileges,
  schemaModule,
  hasPrivilege,
  canReadMedia,
  publicUser,
};
