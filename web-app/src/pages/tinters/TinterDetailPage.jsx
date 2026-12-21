import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';

import { getTinter } from '../../api/catalog.js';
import { DetailSkeleton } from '../../components/PageSkeletons.jsx';
import { BrandBadge, PortalButton, StatusBadge, SystemTypeBadge } from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate, formatMoney, formatNumber } from '../../utils/format.js';

export default function TinterDetailPage() {
  const { tinterId } = useParams();
  const { token, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [tinter, setTinter] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTinter(token, tinterId)
      .then(setTinter)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [tinterId, token]);

  if (loading) {
    return <DetailSkeleton />;
  }

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 960 }}>
      <Box>
        <PortalButton
          tone="ghost"
          size="small"
          component={Link}
          to="/tinters"
          startIcon={<ArrowBackRoundedIcon />}
          sx={{ px: 1, ml: -1, color: '#52635a' }}
        >
          Back to Tinter Master
        </PortalButton>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      {tinter ? (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 2,
                flexWrap: 'wrap',
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="overline" sx={{ color: '#168443', fontWeight: 700, letterSpacing: '0.1em' }}>
                  Tinter Details
                </Typography>
                <Stack direction="row" spacing={1.25} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
                  <Typography
                    variant="h4"
                    sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}
                  >
                    {tinter.code}
                  </Typography>
                  <Typography variant="h4" sx={{ fontWeight: 600 }}>
                    {tinter.description}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
                  <BrandBadge brand={tinter.brand} />
                  <SystemTypeBadge type={tinter.system_type} />
                  <StatusBadge status={tinter.status} />
                </Stack>
              </Box>
              {isAdmin ? (
                <PortalButton
                  component={Link}
                  to={`/tinters/${tinter.id}/edit`}
                  startIcon={<EditOutlinedIcon />}
                >
                  Edit Tinter
                </PortalButton>
              ) : null}
            </Box>

            <Divider sx={{ my: 2.5 }} />

            <Stack spacing={2.5}>
              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ color: '#0b3d25', fontWeight: 700, mb: 1.5, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.06em' }}
                >
                  Identification &amp; Classification
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
                    gap: 2,
                  }}
                >
                  <DetailItem label="Manufacturer Code" value={tinter.code} mono />
                  <DetailItem label="Description" value={tinter.description} />
                  <DetailItem label="Brand" value={<BrandBadge brand={tinter.brand} />} />
                  <DetailItem label="System Type" value={<SystemTypeBadge type={tinter.system_type} />} />
                </Box>
              </Box>

              <Divider />

              <Box>
                <Typography
                  variant="subtitle2"
                  sx={{ color: '#0b3d25', fontWeight: 700, mb: 1.5, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.06em' }}
                >
                  Specifications &amp; Pricing
                </Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(5, minmax(0, 1fr))' },
                    gap: 2,
                  }}
                >
                  <DetailItem label="Unit" value={tinter.unit} />
                  <DetailItem label="Container (Ltr)" value={`${formatNumber(tinter.ltr, 2)} L`} numeric />
                  <DetailItem label="Specific Gravity (S.Gr)" value={formatNumber(tinter.specific_gravity, 3)} numeric />
                  <DetailItem label="Price (per L)" value={formatMoney(tinter.price)} numeric highlight />
                  <DetailItem label="Last Updated" value={formatDate(tinter.updated_at)} />
                </Box>
              </Box>
            </Stack>
          </Paper>
        </>
      ) : null}
    </Stack>
  );
}

function DetailItem({ label, value, mono = false, numeric = false, highlight = false }) {
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 2,
        bgcolor: '#f8fbf8',
        border: '1px solid #e7efe9',
      }}
    >
      <Typography variant="caption" sx={{ color: '#64736a', fontWeight: 600, display: 'block', mb: 0.5 }}>
        {label}
      </Typography>
      <Typography
        component="div"
        sx={{
          fontWeight: 700,
          color: highlight ? '#168443' : '#172b20',
          fontFamily: mono ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' : 'inherit',
          fontVariantNumeric: numeric ? 'tabular-nums' : 'normal',
          wordBreak: 'break-word',
        }}
      >
        {value}
      </Typography>
    </Box>
  );
}
