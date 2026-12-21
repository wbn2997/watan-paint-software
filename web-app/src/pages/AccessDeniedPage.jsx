import { Link } from 'react-router-dom';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';

import { getRoleHome, getRoleLabel } from '../auth/permissions.js';
import { PortalButton } from '../components/PortalUI.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function AccessDeniedPage() {
  const { user } = useAuth();
  const roleLabel = getRoleLabel(user?.role);
  const home = getRoleHome(user?.role);

  return (
    <Box sx={{ display: 'grid', placeItems: 'center', py: { xs: 4, md: 8 } }}>
      <Paper variant="outlined" sx={{ maxWidth: 480, width: '100%', p: { xs: 3, md: 4 }, textAlign: 'center' }}>
        <Stack spacing={2} alignItems="center">
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              bgcolor: '#fff5f5',
              border: '1px solid #f1c4c0',
              color: '#c2372d',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <LockOutlinedIcon fontSize="medium" />
          </Box>
          <Typography variant="overline" sx={{ color: '#c2372d', fontWeight: 700, letterSpacing: '0.1em' }}>
            403 · Access Denied
          </Typography>
          <Typography variant="h5">You do not have permission to view this page</Typography>
          <Typography variant="body2" color="text.secondary">
            Your current role (<strong>{roleLabel}</strong>) is not authorized to access this section or perform this action.
          </Typography>
          <PortalButton component={Link} to={home} sx={{ mt: 1 }}>
            Return to Dashboard
          </PortalButton>
        </Stack>
      </Paper>
    </Box>
  );
}
