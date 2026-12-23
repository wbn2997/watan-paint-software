import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';

import { listBrands } from '../../api/brands.js';
import { createTinter, getTinter, updateTinter } from '../../api/catalog.js';
import { DetailSkeleton } from '../../components/PageSkeletons.jsx';
import { PortalButton } from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';

const EMPTY = {
  code: '',
  description: '',
  brand: '',
  system_type: '',
  unit: 'LTR',
  ltr: '1.00',
  specific_gravity: '',
  price: '',
  status: 'active',
};

function validate(form, allowedBrands) {
  const errors = {};
  if (!form.code.trim()) errors.code = 'CODE is required.';
  if (form.description.trim().length < 2) errors.description = 'DESCRIPTION must be at least 2 characters.';
  const normalizedBrand = form.brand.trim().toUpperCase();
  if (!normalizedBrand || !allowedBrands.includes(normalizedBrand)) {
    errors.brand = 'Select an active brand from Brand Master.';
  }
  if (!['1K', '2K'].includes(form.system_type)) errors.system_type = 'Select a System Type (1K or 2K).';
  if (!['GLN', 'LTR'].includes(form.unit)) errors.unit = 'Unit must be GLN or LTR.';
  const ltr = Number(form.ltr);
  if (!(ltr > 0)) errors.ltr = 'Ltr must be a decimal greater than zero.';
  const gravity = Number(form.specific_gravity);
  if (!(gravity > 0) || gravity > 5) errors.specific_gravity = 'S.Gr must be a decimal greater than zero.';
  const price = Number(form.price);
  if (form.price === '' || Number.isNaN(price) || price < 0) errors.price = 'Price must be a decimal amount.';
  return errors;
}

export default function TinterFormPage() {
  const { tinterId } = useParams();
  const isEdit = Boolean(tinterId);
  const { token } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [brands, setBrands] = useState([]);
  const [brandsLoading, setBrandsLoading] = useState(true);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(isEdit);

  useEffect(() => {
    let cancelled = false;
    setBrandsLoading(true);
    listBrands(token, { active_only: true })
      .then((res) => {
        if (cancelled) return;
        const activeNames = (res.items || [])
          .map((item) => String(item.name).trim().toUpperCase())
          .filter(Boolean);
        setBrands((current) => Array.from(new Set([...activeNames, ...current])));
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) setBrandsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!isEdit) {
      return;
    }
    getTinter(token, tinterId)
      .then((tinter) => {
        const canonicalBrand = (tinter.brand || 'WATAN').trim().toUpperCase() || 'WATAN';
        setBrands((current) =>
          current.includes(canonicalBrand) ? current : [...current, canonicalBrand],
        );
        setForm({
          code: tinter.code,
          description: tinter.description || tinter.name || '',
          brand: canonicalBrand,
          system_type: tinter.system_type || '',
          unit: tinter.unit === 'GLN' ? 'GLN' : 'LTR',
          ltr: String(tinter.ltr ?? ''),
          specific_gravity: String(tinter.specific_gravity ?? ''),
          price: String(tinter.price ?? ''),
          status: tinter.status,
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [isEdit, tinterId, token]);

  const update = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    const nextErrors = validate(form, brands);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      return;
    }
    setSaving(true);
    try {
      const payload = {
        code: form.code.trim(),
        description: form.description.trim(),
        brand: form.brand.trim().toUpperCase(),
        system_type: form.system_type,
        unit: form.unit,
        ltr: Number(form.ltr),
        specific_gravity: Number(form.specific_gravity),
        price: Number(form.price),
        status: form.status,
      };
      const saved = isEdit ? await updateTinter(token, tinterId, payload) : await createTinter(token, payload);
      navigate(`/tinters/${saved.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  return (
    <Stack spacing={2.5} component="form" onSubmit={handleSubmit} sx={{ maxWidth: 960 }}>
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
        <Typography variant="overline" sx={{ color: '#168443', fontWeight: 700, letterSpacing: '0.1em', display: 'block', mt: 0.5 }}>
          Tinter Master
        </Typography>
        <Typography variant="h4">{isEdit ? 'Edit Tinter' : 'Create Tinter'}</Typography>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}

      <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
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
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              <TextField
                size="small"
                label="Code"
                value={form.code}
                onChange={(event) => update('code', event.target.value)}
                error={Boolean(errors.code)}
                helperText={errors.code || 'Original manufacturer tinter code'}
                required
              />
              <TextField
                size="small"
                label="Description"
                value={form.description}
                onChange={(event) => update('description', event.target.value)}
                error={Boolean(errors.description)}
                helperText={errors.description || 'Tinter description or shade name'}
                required
              />
              <Autocomplete
                size="small"
                options={brands}
                loading={brandsLoading}
                value={form.brand || null}
                onChange={(_, nextValue) => update('brand', nextValue || '')}
                autoHighlight
                disableClearable={false}
                noOptionsText="No active brands found"
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Brand"
                    error={Boolean(errors.brand)}
                    helperText={errors.brand || 'Search and select an active brand from Brand Master'}
                    required
                  />
                )}
              />
              <TextField
                select
                size="small"
                label="System Type"
                value={form.system_type}
                onChange={(event) => update('system_type', event.target.value)}
                error={Boolean(errors.system_type)}
                helperText={
                  errors.system_type ||
                  (isEdit && !form.system_type
                    ? 'This existing tinter requires classification — select 1K or 2K.'
                    : 'Select 1K or 2K paint system')
                }
                required
              >
                <MenuItem value="" disabled>
                  Select System Type
                </MenuItem>
                <MenuItem value="1K">1K</MenuItem>
                <MenuItem value="2K">2K</MenuItem>
              </TextField>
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
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              <TextField
                select
                size="small"
                label="Unit"
                value={form.unit}
                onChange={(event) => update('unit', event.target.value)}
                error={Boolean(errors.unit)}
                helperText={errors.unit || 'GLN or LTR'}
              >
                <MenuItem value="GLN">GLN</MenuItem>
                <MenuItem value="LTR">LTR</MenuItem>
              </TextField>
              <TextField
                size="small"
                label="Ltr"
                type="number"
                inputProps={{ step: '0.01', min: '0.001' }}
                value={form.ltr}
                onChange={(event) => update('ltr', event.target.value)}
                error={Boolean(errors.ltr)}
                helperText={errors.ltr || 'Container volume (e.g. 3.60 or 1.00)'}
                required
              />
              <TextField
                size="small"
                label="Specific Gravity (S.Gr)"
                type="number"
                inputProps={{ step: '0.001', min: '0.001' }}
                value={form.specific_gravity}
                onChange={(event) => update('specific_gravity', event.target.value)}
                error={Boolean(errors.specific_gravity)}
                helperText={errors.specific_gravity || 'Used for weight-to-volume math'}
                required
              />
              <TextField
                size="small"
                label="Price (PKR / L)"
                type="number"
                inputProps={{ step: '0.01', min: '0' }}
                value={form.price}
                onChange={(event) => update('price', event.target.value)}
                error={Boolean(errors.price)}
                helperText={errors.price || 'Selling price per liter'}
                required
              />
              <TextField
                select
                size="small"
                label="Status"
                value={form.status}
                onChange={(event) => update('status', event.target.value)}
                helperText="Inactive tinters cannot be used in new formulas."
              >
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </TextField>
            </Box>
          </Box>

          <Divider />

          <Stack direction="row" spacing={1.25} justifyContent="flex-end" flexWrap="wrap" useFlexGap>
            <PortalButton tone="secondary" component={Link} to={isEdit ? `/tinters/${tinterId}` : '/tinters'} disabled={saving}>
              Cancel
            </PortalButton>
            <PortalButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Tinter'}
            </PortalButton>
          </Stack>
        </Stack>
      </Paper>
    </Stack>
  );
}
