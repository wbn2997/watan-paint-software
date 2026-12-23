import { useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';

import { getNavItemsForRole } from '../auth/permissions.js';
import PortalHeader from '../components/PortalHeader.jsx';
import PortalSidebar from '../components/PortalSidebar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import './PortalLayout.css';

function pageTitle(pathname) {
  if (pathname.startsWith('/tinters/new')) return 'Add tinter';
  if (pathname.includes('/tinters/') && pathname.endsWith('/edit')) return 'Edit tinter';
  if (pathname.startsWith('/tinters/')) return 'Tinter details';
  if (pathname === '/tinters') return 'Tinter Master';
  if (pathname.startsWith('/brands')) return 'Brand Master';
  if (pathname.startsWith('/formulas/new')) return 'Create formula';
  if (pathname.includes('/formulas/') && pathname.endsWith('/edit')) return 'Edit formula';
  if (pathname.includes('/formulas/') && pathname.endsWith('/history')) return 'Formula history';
  if (pathname.startsWith('/formulas/')) return 'Formula details';
  if (pathname === '/formulas') return 'Formulas';
  if (pathname.includes('/customers/pending')) return 'Pending approvals';
  if (pathname.includes('/customers/')) return 'Customer details';
  if (pathname.includes('/customers')) return 'Customers';
  if (pathname.startsWith('/admin/staff')) return 'Staff';
  if (pathname.startsWith('/audit-trail') || pathname.startsWith('/analytics')) return 'Audit Trail';
  return 'Dashboard';
}

export default function PortalLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const theme = useTheme();
  const isDesktop = useMediaQuery(theme.breakpoints.up('md'));
  const [navOpen, setNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const title = useMemo(() => pageTitle(location.pathname), [location.pathname]);
  const navItems = useMemo(() => getNavItemsForRole(user?.role), [user?.role]);

  const toggleSidebar = () => {
    if (isDesktop) {
      setSidebarCollapsed((current) => !current);
    } else {
      setNavOpen(true);
    }
  };

  return (
    <Box className="portal-layout">
      <PortalSidebar
        items={navItems}
        user={user}
        isDesktop={isDesktop}
        open={navOpen}
        collapsed={sidebarCollapsed}
        onClose={() => setNavOpen(false)}
      />
      <Box className="portal-layout__content">
        <PortalHeader
          title={title}
          user={user}
          isDesktop={isDesktop}
          collapsed={sidebarCollapsed}
          onToggle={toggleSidebar}
          onLogout={logout}
        />
        <Box component="main" className="portal-layout__main">
          <Box className="portal-layout__page">
            <Outlet />
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
