import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';

import { createBrand, deleteBrand, listBrands, updateBrand } from '../../api/brands.js';
import { canMutate } from '../../auth/permissions.js';
import { TableSkeleton } from '../../components/PageSkeletons.jsx';
import {
  BrandBadge,
  PortalButton,
  PortalIconButton,
  SearchField,
  SearchFilters,
  StatusBadge,
} from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/format.js';

const EMPTY_FORM = { name: '', status: 'active' };

export default function BrandsPage() {
  const { token, user } = useAuth();
  const isAdmin = canMutate(user?.role);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [notice, setNotice] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingBrand, setEditingBrand] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listBrands(token, {
        search,
        status: statusFilter,
      });
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, search, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreateModal = () => {
    setEditingBrand(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (brand) => {
    setEditingBrand(brand);
    setForm({ name: brand.name, status: brand.status });
    setFormError('');
    setFormOpen(true);
  };

  const closeFormModal = () => {
    if (saving) return;
    setFormOpen(false);
    setEditingBrand(null);
    setForm(EMPTY_FORM);
    setFormError('');
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const cleanedName = form.name.trim().toUpperCase();
    if (cleanedName.length < 2) {
      setFormError('Brand name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setFormError('');
    setError('');
    setNotice('');
    try {
      const payload = { name: cleanedName, status: form.status };
      if (editingBrand) {
        await updateBrand(token, editingBrand.id, payload);
        setNotice(`Brand "${cleanedName}" updated.`);
      } else {
        await createBrand(token, payload);
        setNotice(`Brand "${cleanedName}" created.`);
      }
      setFormOpen(false);
      setEditingBrand(null);
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError('');
    setWarning('');
    setNotice('');
    try {
      await deleteBrand(token, pendingDelete.id);
      setNotice(`Brand "${pendingDelete.name}" deleted.`);
      setPendingDelete(null);
      await load();
    } catch (err) {
      setPendingDelete(null);
      if (err.status === 409) {
        setWarning(err.message);
      } else {
        setError(err.message);
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="overline" sx={{ color: '#168443', fontWeight: 700, letterSpacing: '0.1em' }}>
            Brand Master
          </Typography>
          <Typography variant="h4">Manage Brands</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            Centralized manufacturer brand directory used across Tinter Master and Formula Management.
          </Typography>
        </Box>
        {isAdmin ? (
          <PortalButton startIcon={<AddOutlinedIcon />} onClick={openCreateModal}>
            Add Brand
          </PortalButton>
        ) : null}
      </Box>

      {error ? <Alert severity="error" onClose={() => setError('')}>{error}</Alert> : null}
      {warning ? <Alert severity="warning" onClose={() => setWarning('')}>{warning}</Alert> : null}
      {notice ? <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert> : null}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <SearchFilters
          aria-label="Search and filter brands"
          onSubmit={(event) => event.preventDefault()}
        >
          <SearchField
            label="Search brand name"
            fullWidth
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <MenuItem value="">All statuses</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
            </Select>
          </FormControl>
        </SearchFilters>
      </Paper>

      {loading ? <TableSkeleton /> : null}

      {!loading && !error && data.items.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6">No brands found</Typography>
          <Typography color="text.secondary">
            {search || statusFilter
              ? 'No brands match the current search or filter.'
              : 'Add your first manufacturer brand to use in Tinter Master.'}
          </Typography>
        </Paper>
      ) : null}

      {!loading && data.items.length > 0 ? (
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Brand Name</TableCell>
                <TableCell align="right">Linked Tinters</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Last Updated</TableCell>
                {isAdmin ? <TableCell align="right">Actions</TableCell> : null}
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((brand) => (
                <TableRow key={brand.id} hover>
                  <TableCell>
                    <BrandBadge brand={brand.name} />
                  </TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                    {brand.tinter_count}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={brand.status} />
                  </TableCell>
                  <TableCell>{formatDate(brand.updated_at)}</TableCell>
                  {isAdmin ? (
                    <TableCell align="right">
                      <div className="portal-icon-actions">
                        <PortalIconButton
                          label={`Edit ${brand.name}`}
                          onClick={() => openEditModal(brand)}
                        >
                          <EditOutlinedIcon />
                        </PortalIconButton>
                        <PortalIconButton
                          tone="danger"
                          label={`Delete ${brand.name}`}
                          onClick={() => setPendingDelete(brand)}
                        >
                          <DeleteOutlineRoundedIcon />
                        </PortalIconButton>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : null}

      <Dialog open={formOpen} onClose={closeFormModal} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleSave}>
          <DialogTitle>{editingBrand ? 'Edit Brand' : 'Add Brand'}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {formError ? <Alert severity="error">{formError}</Alert> : null}
              <TextField
                size="small"
                label="Brand Name"
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                helperText="Stored in uppercase (e.g. NUMIX, NCR, WATAN). Duplicate names are prevented."
                required
                autoFocus
                fullWidth
              />
              <TextField
                select
                size="small"
                label="Status"
                value={form.status}
                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                helperText="Only active brands appear in the Create Tinter dropdown."
                fullWidth
              >
                <MenuItem value="active">Active</MenuItem>
                <MenuItem value="inactive">Inactive</MenuItem>
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <PortalButton tone="secondary" onClick={closeFormModal} disabled={saving}>
              Cancel
            </PortalButton>
            <PortalButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : editingBrand ? 'Save Changes' : 'Create Brand'}
            </PortalButton>
          </DialogActions>
        </Box>
      </Dialog>

      <Dialog open={Boolean(pendingDelete)} onClose={() => (!deleting ? setPendingDelete(null) : null)}>
        <DialogTitle>Delete brand</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Delete brand <strong>{pendingDelete?.name}</strong>? This action cannot be undone.
            {pendingDelete?.tinter_count > 0
              ? ` Note: ${pendingDelete.tinter_count} tinter${pendingDelete.tinter_count === 1 ? ' is' : 's are'} currently linked to this brand.`
              : ''}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <PortalButton tone="secondary" onClick={() => setPendingDelete(null)} disabled={deleting}>
            Cancel
          </PortalButton>
          <PortalButton tone="dangerPrimary" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete brand'}
          </PortalButton>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
