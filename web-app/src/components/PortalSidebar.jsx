import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import FormatListBulletedOutlinedIcon from '@mui/icons-material/FormatListBulletedOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import { NavLink } from 'react-router-dom';

import logoArabic from '../assets/logo-arabic.png';
import logoLockup from '../assets/logo-lockup.png';
import { getRoleLabel } from '../auth/permissions.js';
import { getPortalInitials } from './PortalUI.jsx';
import './PortalSidebar.css';

export const DRAWER_WIDTH = 264;
export const COLLAPSED_DRAWER_WIDTH = 80;

const NAV_ICONS = {
  Dashboard: DashboardOutlinedIcon,
  'Tinter Master': PaletteOutlinedIcon,
  'Brand Master': LocalOfferOutlinedIcon,
  Formulas: FormatListBulletedOutlinedIcon,
  Customers: GroupsOutlinedIcon,
  'Pending Approvals': PendingActionsOutlinedIcon,
  'Pending approvals': PendingActionsOutlinedIcon,
  Staff: BadgeOutlinedIcon,
  'Audit Trail': HistoryOutlinedIcon,
};

export default function PortalSidebar({
  items,
  user,
  isDesktop,
  open,
  collapsed,
  onClose,
}) {
  const width = isDesktop && collapsed ? COLLAPSED_DRAWER_WIDTH : DRAWER_WIDTH;

  return (
    <Drawer
      variant={isDesktop ? 'permanent' : 'temporary'}
      open={isDesktop || open}
      onClose={onClose}
      ModalProps={{ keepMounted: true }}
      sx={{
        width: isDesktop ? width : 0,
        flexShrink: 0,
        '& .MuiDrawer-paper': {
          width,
          boxSizing: 'border-box',
          position: isDesktop ? 'relative' : 'fixed',
          height: isDesktop ? '100%' : '100dvh',
          borderRight: '1px solid #E2E8E5',
        },
      }}
    >
      <Box className={`portal-sidebar${collapsed ? ' portal-sidebar--collapsed' : ''}`}>
        <Box className="portal-sidebar__brand">
          <Box
            component="img"
            src={collapsed ? logoArabic : logoLockup}
            alt="WATAN"
            className="portal-sidebar__logo"
          />
          {!collapsed ? (
            <Typography className="portal-sidebar__tagline">AUTO REFINISH PAINT</Typography>
          ) : null}
        </Box>

        <Box component="nav" aria-label="Admin navigation" className="portal-sidebar__nav">
          {items.map((item) => {
            const Icon = NAV_ICONS[item.label] || DashboardOutlinedIcon;
            return (
              <Tooltip
                key={item.to}
                title={collapsed ? item.label : ''}
                placement="right"
                disableHoverListener={!collapsed}
              >
                <span className="portal-sidebar__tooltip-anchor">
                  <NavLink
                    to={item.to}
                    end={item.end}
                    onClick={onClose}
                    className={({ isActive }) =>
                      isActive
                        ? 'portal-sidebar__link portal-sidebar__link--active'
                        : 'portal-sidebar__link'
                    }
                  >
                    <Icon aria-hidden="true" />
                    {!collapsed ? <span>{item.label}</span> : null}
                  </NavLink>
                </span>
              </Tooltip>
            );
          })}
        </Box>

        <Box className="portal-sidebar__profile">
          <Avatar className="portal-sidebar__avatar">{getPortalInitials(user?.full_name)}</Avatar>
          {!collapsed ? (
            <Box className="portal-sidebar__profile-copy">
              <Typography noWrap className="portal-sidebar__name">
                {user?.full_name}
              </Typography>
              <Typography className="portal-sidebar__role">
                {getRoleLabel(user?.role)}
              </Typography>
            </Box>
          ) : null}
        </Box>
      </Box>
    </Drawer>
  );
}
