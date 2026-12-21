import { useState } from 'react';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';

import { getRoleLabel } from '../auth/permissions.js';
import { getPortalInitials, PortalButton, StatusBadge } from './PortalUI.jsx';
import './PortalHeader.css';

export default function PortalHeader({ title, user, isDesktop, collapsed, onToggle, onLogout }) {
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const menuOpen = Boolean(menuAnchor);
  const accountRole = getRoleLabel(user?.role);
  const identity =
    user?.role === 'admin'
      ? 'WATAN Admin'
      : user?.role === 'accounts'
        ? 'WATAN Accounts'
        : 'WATAN Sales';
  const toggleLabel = isDesktop
    ? collapsed
      ? 'Expand sidebar'
      : 'Collapse sidebar'
    : 'Open navigation';

  const closeMenu = () => setMenuAnchor(null);

  const handleOpenProfile = () => {
    closeMenu();
    setProfileOpen(true);
  };

  const handleRequestLogout = () => {
    closeMenu();
    setLogoutOpen(true);
  };

  const handleConfirmLogout = () => {
    setLogoutOpen(false);
    onLogout();
  };

  return (
    <>
      <AppBar position="sticky" elevation={0} className="portal-header">
        <Toolbar className="portal-header__toolbar">
          <Tooltip title={toggleLabel}>
            <IconButton
              onClick={onToggle}
              aria-label={toggleLabel}
              className="portal-header__toggle"
              size="small"
            >
              {isDesktop && !collapsed ? <ChevronLeftRoundedIcon /> : <MenuRoundedIcon />}
            </IconButton>
          </Tooltip>

          <Box className="portal-header__title">
            <Typography className="portal-header__eyebrow">{identity} Portal</Typography>
            <Typography component="h1" className="portal-header__page-title" noWrap>
              {title}
            </Typography>
          </Box>

          <Box className="portal-header__right">
            <ButtonBase
              onClick={(event) => setMenuAnchor(event.currentTarget)}
              aria-label="Open user profile menu"
              aria-controls={menuOpen ? 'portal-profile-menu' : undefined}
              aria-haspopup="true"
              aria-expanded={menuOpen ? 'true' : undefined}
              className={`portal-header__profile-trigger${menuOpen ? ' portal-header__profile-trigger--open' : ''}`}
            >
              <Avatar className="portal-header__avatar">{getPortalInitials(user?.full_name)}</Avatar>
              <Box className="portal-header__account-copy">
                <Typography noWrap className="portal-header__name">
                  {user?.full_name}
                </Typography>
                <Typography className="portal-header__identity">{accountRole}</Typography>
              </Box>
              <KeyboardArrowDownRoundedIcon className="portal-header__caret" fontSize="small" />
            </ButtonBase>
          </Box>
        </Toolbar>
      </AppBar>

      <Menu
        id="portal-profile-menu"
        anchorEl={menuAnchor}
        open={menuOpen}
        onClose={closeMenu}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          elevation: 2,
          sx: {
            mt: 1,
            minWidth: 230,
            borderRadius: 2,
            border: '1px solid #e2eae3',
            boxShadow: '0 10px 28px rgba(11, 61, 37, 0.12)',
          },
        }}
      >
        <Box sx={{ px: 2, py: 1.25 }}>
          <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: '#0b3d25' }} noWrap>
            {user?.full_name}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: '#64736a' }} noWrap>
            {user?.email}
          </Typography>
          <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#168443', mt: 0.25 }}>
            {accountRole}
          </Typography>
        </Box>
        <Divider />
        <MenuItem onClick={handleOpenProfile} sx={{ py: 1, fontSize: '0.875rem' }}>
          <ListItemIcon sx={{ minWidth: 30 }}>
            <PersonOutlineRoundedIcon fontSize="small" sx={{ color: '#168443' }} />
          </ListItemIcon>
          My Profile
        </MenuItem>
        <Divider />
        <MenuItem onClick={handleRequestLogout} sx={{ py: 1, fontSize: '0.875rem', color: '#b42318' }}>
          <ListItemIcon sx={{ minWidth: 30 }}>
            <LogoutRoundedIcon fontSize="small" sx={{ color: '#c2372d' }} />
          </ListItemIcon>
          Logout
        </MenuItem>
      </Menu>

      <Dialog open={profileOpen} onClose={() => setProfileOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>My Profile</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar
                sx={{
                  width: 48,
                  height: 48,
                  bgcolor: '#edf7f0',
                  color: '#0b3d25',
                  fontWeight: 700,
                }}
              >
                {getPortalInitials(user?.full_name)}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700, color: '#0b3d25' }} noWrap>
                  {user?.full_name}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {user?.email}
                </Typography>
              </Box>
            </Stack>
            <Divider />
            <Stack spacing={1.25}>
              <ProfileRow label="Role" value={accountRole} />
              <ProfileRow label="Account Status" value={<StatusBadge status={user?.status || 'active'} />} />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <PortalButton tone="secondary" onClick={() => setProfileOpen(false)}>
            Close
          </PortalButton>
        </DialogActions>
      </Dialog>

      <Dialog open={logoutOpen} onClose={() => setLogoutOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Confirm Logout</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Sign out of your WATAN {accountRole.toLowerCase()} session?
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <PortalButton tone="secondary" onClick={() => setLogoutOpen(false)}>
            Cancel
          </PortalButton>
          <PortalButton tone="dangerPrimary" onClick={handleConfirmLogout}>
            Logout
          </PortalButton>
        </DialogActions>
      </Dialog>
    </>
  );
}

function ProfileRow({ label, value }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="div" variant="body2" sx={{ fontWeight: 600, color: '#172b20' }}>
        {value}
      </Typography>
    </Box>
  );
}
