export const ROLES = {
  ADMIN: 'admin',
  ACCOUNTS: 'accounts',
  SALES: 'sales',
};

export const PORTAL_ROLES = [ROLES.ADMIN, ROLES.ACCOUNTS, ROLES.SALES];

export const ROLE_LABELS = {
  admin: 'Administrator',
  accounts: 'Accounts',
  sales: 'Sales',
};

export const ROLE_HOME = {
  admin: '/admin',
  accounts: '/accounts',
  sales: '/sales',
};

export function isPortalRole(role) {
  return PORTAL_ROLES.includes(role);
}

export function getRoleLabel(role) {
  return ROLE_LABELS[role] || 'Staff';
}

export function getRoleHome(role) {
  return ROLE_HOME[role] || '/login';
}

export function isAdminRole(role) {
  return role === ROLES.ADMIN;
}

export function isAccountsRole(role) {
  return role === ROLES.ACCOUNTS;
}

export function isSalesRole(role) {
  return role === ROLES.SALES;
}

export function canMutate(role) {
  return role === ROLES.ADMIN;
}

export function canViewCosting(role) {
  return role === ROLES.ADMIN || role === ROLES.ACCOUNTS;
}

export function canAccessCustomers(role) {
  return role === ROLES.ADMIN || role === ROLES.ACCOUNTS;
}

export function canAccessStaff(role) {
  return role === ROLES.ADMIN || role === ROLES.ACCOUNTS;
}

export function canAccessAnalytics(role) {
  return role === ROLES.ADMIN;
}

export function getNavItemsForRole(role) {
  const home = getRoleHome(role);
  if (role === ROLES.SALES) {
    return [
      { to: home, label: 'Dashboard', end: true },
      { to: '/tinters', label: 'Tinter Master' },
      { to: '/formulas', label: 'Formulas' },
    ];
  }

  const items = [
    { to: home, label: 'Dashboard', end: true },
    { to: '/tinters', label: 'Tinter Master' },
    { to: '/brands', label: 'Brand Master' },
    { to: '/formulas', label: 'Formulas' },
    { to: '/admin/customers', label: 'Customers', end: true },
    { to: '/admin/customers/pending', label: 'Pending Approvals' },
    { to: '/admin/staff', label: 'Staff' },
  ];

  if (role === ROLES.ADMIN) {
    items.push({ to: '/audit-trail', label: 'Audit Trail' });
  }

  return items;
}
