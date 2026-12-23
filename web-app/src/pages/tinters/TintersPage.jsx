import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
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
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';

import { deleteTinter, exportTinters, importTintersFile, listTinters } from '../../api/catalog.js';
import { TableSkeleton } from '../../components/PageSkeletons.jsx';
import {
  BrandBadge,
  PortalButton,
  PortalIconButton,
  SearchField,
  SearchFilters,
  StatusBadge,
  SystemTypeBadge,
} from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatNumber } from '../../utils/format.js';

export default function TintersPage() {
  const { token, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('');
  const [systemType, setSystemType] = useState('');
  const [unit, setUnit] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [data, setData] = useState({ items: [], total: 0, units: ['GLN', 'LTR'], brands: [], unclassified_count: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importBusy, setImportBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listTinters(token, {
        search,
        brand,
        system_type: systemType,
        unit,
        status,
        page: page + 1,
        page_size: pageSize,
        sort_by: 'code',
        sort_dir: 'asc',
      });
      setData(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token, search, brand, systemType, unit, status, page, pageSize]);

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const preview = await importTintersFile(token, file, { dryRun: true });
      setImportFile(file);
      setImportPreview(preview);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const closeImportPreview = () => {
    if (importBusy) return;
    setImportFile(null);
    setImportPreview(null);
  };

  const handleConfirmImport = async () => {
    if (!importFile) return;
    setImportBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await importTintersFile(token, importFile, { dryRun: false });
      setImportFile(null);
      setImportPreview(null);
      setNotice(
        `Import complete: ${result.created} inserted, ${result.updated} updated, ${result.unchanged} unchanged, ${result.failed} failed.`,
      );
      if (result.errors?.length) {
        setError(result.errors.join(' '));
      }
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setImportBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) {
      return;
    }
    setBusy(true);
    setError('');
    setWarning('');
    setNotice('');
    try {
      await deleteTinter(token, pendingDelete.id);
      setNotice(`${pendingDelete.code} deleted.`);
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
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="overline" sx={{ color: '#168443', fontWeight: 700, letterSpacing: '0.1em' }}>
            Tinter Master
          </Typography>
          <Typography variant="h4">Manage Tinters</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            Live catalogue of paint colorants. Search by code, description, or brand and filter by Brand, System Type, Unit, or status.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
          {isAdmin ? (
            <PortalButton component={Link} to="/tinters/new" startIcon={<AddOutlinedIcon />}>
              Create Tinter
            </PortalButton>
          ) : null}
          <PortalButton tone="secondary" startIcon={<FileDownloadOutlinedIcon />} onClick={() => exportTinters(token)}>
            Export Catalogue
          </PortalButton>
          {isAdmin ? (
            <PortalButton tone="secondary" component="label" startIcon={<FileUploadOutlinedIcon />} disabled={busy}>
              Import CSV/Excel
              <input type="file" accept=".csv,.xlsx" hidden onChange={handleImport} />
            </PortalButton>
          ) : null}
        </Stack>
      </Box>

      {error ? <Alert severity="error" onClose={() => setError('')}>{error}</Alert> : null}
      {warning ? <Alert severity="warning" onClose={() => setWarning('')}>{warning}</Alert> : null}
      {notice ? <Alert severity="success" onClose={() => setNotice('')}>{notice}</Alert> : null}
      {!loading && data.unclassified_count > 0 ? (
        <Alert
          severity="warning"
          action={
            systemType !== 'UNCLASSIFIED' ? (
              <PortalButton
                tone="secondary"
                size="small"
                onClick={() => {
                  setSystemType('UNCLASSIFIED');
                  setPage(0);
                }}
              >
                Review unclassified ({data.unclassified_count})
              </PortalButton>
            ) : null
          }
        >
          {data.unclassified_count} existing {data.unclassified_count === 1 ? 'tinter requires' : 'tinters require'} 1K / 2K system classification.
        </Alert>
      ) : null}

      <Paper variant="outlined" sx={{ p: 2 }}>
        <SearchFilters
          aria-label="Search and filter tinters"
          className="portal-search-filters--tinter"
          onSubmit={(event) => event.preventDefault()}
        >
          <SearchField
            label="Search code, description, or brand"
            fullWidth
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
          <FormControl size="small" sx={{ minWidth: 145 }}>
            <InputLabel>Brand</InputLabel>
            <Select
              label="Brand"
              value={brand}
              onChange={(event) => {
                setBrand(event.target.value);
                setPage(0);
              }}
            >
              <MenuItem value="">All brands</MenuItem>
              {(data.brands?.length ? data.brands : ['NCR', 'NUMIX', 'WATAN']).map((item) => (
                <MenuItem key={item} value={item}>
                  {item}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 165 }}>
            <InputLabel>System Type</InputLabel>
            <Select
              label="System Type"
              value={systemType}
              onChange={(event) => {
                setSystemType(event.target.value);
                setPage(0);
              }}
            >
              <MenuItem value="">All types</MenuItem>
              <MenuItem value="1K">1K</MenuItem>
              <MenuItem value="2K">2K</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 130 }}>
            <InputLabel>Unit</InputLabel>
            <Select
              label="Unit"
              value={unit}
              onChange={(event) => {
                setUnit(event.target.value);
                setPage(0);
              }}
            >
              <MenuItem value="">All units</MenuItem>
              <MenuItem value="GLN">GLN</MenuItem>
              <MenuItem value="LTR">LTR</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" sx={{ minWidth: 135 }}>
            <InputLabel>Status</InputLabel>
            <Select
              label="Status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(0);
              }}
            >
              <MenuItem value="">All statuses</MenuItem>
              <MenuItem value="active">Active</MenuItem>
              <MenuItem value="inactive">Inactive</MenuItem>
            </Select>
          </FormControl>
        </SearchFilters>
      </Paper>

      {loading ? <TableSkeleton /> : null}
      {!loading && data.items.length === 0 ? (
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h6">No tinters found</Typography>
          <Typography color="text.secondary">
            {search || brand || systemType || unit || status
              ? 'No records match the current search or filters.'
              : 'Create the first tinter to start the live Tinter Master catalogue.'}
          </Typography>
        </Paper>
      ) : null}

      {!loading && data.items.length > 0 ? (
        <TableContainer component={Paper} variant="outlined" className="portal-tinter-table">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Code</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Brand</TableCell>
                <TableCell>System Type</TableCell>
                <TableCell>Unit</TableCell>
                <TableCell align="right">Ltr</TableCell>
                <TableCell align="right">S.Gr</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((tinter) => (
                <TableRow key={tinter.id} hover>
                  <TableCell
                    sx={{
                      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                      fontWeight: 700,
                      color: '#0b3d25',
                    }}
                  >
                    {tinter.code}
                  </TableCell>
                  <TableCell>{tinter.description}</TableCell>
                  <TableCell>
                    <BrandBadge brand={tinter.brand} />
                  </TableCell>
                  <TableCell>
                    <SystemTypeBadge type={tinter.system_type} />
                  </TableCell>
                  <TableCell>{tinter.unit}</TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(tinter.ltr, 2)}
                  </TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                    {formatNumber(tinter.specific_gravity, 2)}
                  </TableCell>
                  <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>
                    {formatMoney(tinter.price)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={tinter.status} />
                  </TableCell>
                  <TableCell align="right">
                    <div className="portal-icon-actions">
                      <PortalIconButton
                        component={Link}
                        to={`/tinters/${tinter.id}`}
                        label="View tinter"
                      >
                        <VisibilityOutlinedIcon />
                      </PortalIconButton>
                      {isAdmin ? (
                        <PortalIconButton
                          component={Link}
                          to={`/tinters/${tinter.id}/edit`}
                          label="Edit tinter"
                        >
                          <EditOutlinedIcon />
                        </PortalIconButton>
                      ) : null}
                      {isAdmin ? (
                        <PortalIconButton
                          tone="danger"
                          label="Delete tinter"
                          onClick={() => setPendingDelete(tinter)}
                        >
                          <DeleteOutlineRoundedIcon />
                        </PortalIconButton>
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div"
            count={data.total}
            page={page}
            onPageChange={(_, next) => setPage(next)}
            rowsPerPage={pageSize}
            onRowsPerPageChange={(event) => {
              setPageSize(Number(event.target.value));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 20, 50]}
          />
        </TableContainer>
      ) : null}

      <Dialog open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)}>
        <DialogTitle>Delete tinter</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Delete {pendingDelete?.code} {pendingDelete?.description}? This cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <PortalButton tone="secondary" onClick={() => setPendingDelete(null)} disabled={busy}>
            Cancel
          </PortalButton>
          <PortalButton tone="dangerPrimary" onClick={handleDelete} disabled={busy}>
            Delete tinter
          </PortalButton>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(importPreview)}
        onClose={closeImportPreview}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Import Preview{importFile ? ` — ${importFile.name}` : ''}
        </DialogTitle>
        <DialogContent dividers>
          {importPreview ? (
            <Stack spacing={2}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(4, 1fr)' },
                  gap: 1.5,
                }}
              >
                <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#EDF7F0', borderColor: '#B7DFC3' }}>
                  <Typography variant="caption" sx={{ color: '#168443', fontWeight: 700 }}>
                    NEW RECORDS
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: '#0B3D25' }}>
                    {importPreview.created}
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#EEF6FF', borderColor: '#BFDBFE' }}>
                  <Typography variant="caption" sx={{ color: '#1D4ED8', fontWeight: 700 }}>
                    TO UPDATE
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: '#1E3A8A' }}>
                    {importPreview.updated}
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5, bgcolor: '#F5F8F5', borderColor: '#E2EAE3' }}>
                  <Typography variant="caption" sx={{ color: '#64736A', fontWeight: 700 }}>
                    UNCHANGED
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: '#172B20' }}>
                    {importPreview.unchanged}
                  </Typography>
                </Paper>
                <Paper variant="outlined" sx={{ p: 1.5, bgcolor: importPreview.failed > 0 ? '#FEECEC' : '#F5F8F5', borderColor: importPreview.failed > 0 ? '#FCA5A5' : '#E2EAE3' }}>
                  <Typography variant="caption" sx={{ color: importPreview.failed > 0 ? '#B42318' : '#64736A', fontWeight: 700 }}>
                    INVALID
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, color: importPreview.failed > 0 ? '#B42318' : '#172B20' }}>
                    {importPreview.failed}
                  </Typography>
                </Paper>
              </Box>

              {importPreview.rows?.length ? (
                <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: 380 }}>
                  <Table size="small" stickyHeader>
                    <TableHead>
                      <TableRow>
                        <TableCell>Row</TableCell>
                        <TableCell>Action</TableCell>
                        <TableCell>Code</TableCell>
                        <TableCell>Brand</TableCell>
                        <TableCell>Type</TableCell>
                        <TableCell>Changes / Details</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {importPreview.rows.map((row) => (
                        <TableRow key={`${row.row_number}-${row.code}-${row.brand}-${row.system_type}`}>
                          <TableCell>{row.row_number}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={
                                row.action === 'insert'
                                  ? 'New'
                                  : row.action === 'update'
                                    ? 'Update'
                                    : row.action === 'unchanged'
                                      ? 'Unchanged'
                                      : 'Invalid'
                              }
                              sx={{
                                height: 22,
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                bgcolor:
                                  row.action === 'insert'
                                    ? '#EDF7F0'
                                    : row.action === 'update'
                                      ? '#EEF6FF'
                                      : row.action === 'invalid'
                                        ? '#FEECEC'
                                        : '#F1F5F2',
                                color:
                                  row.action === 'insert'
                                    ? '#168443'
                                    : row.action === 'update'
                                      ? '#1D4ED8'
                                      : row.action === 'invalid'
                                        ? '#B42318'
                                        : '#64736A',
                              }}
                            />
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>{row.code || '—'}</TableCell>
                          <TableCell>{row.brand || '—'}</TableCell>
                          <TableCell>{row.system_type || '—'}</TableCell>
                          <TableCell>
                            {row.action === 'invalid' ? (
                              <Typography variant="caption" sx={{ color: '#B42318' }}>
                                {row.error}
                              </Typography>
                            ) : row.action === 'update' && row.changes?.length ? (
                              <Stack spacing={0.25}>
                                {row.changes.map((chg) => (
                                  <Typography key={chg.field} variant="caption" sx={{ color: '#172B20' }}>
                                    <strong>{chg.label}:</strong>{' '}
                                    {chg.field === 'price' ? formatMoney(chg.before) : String(chg.before ?? '—')} →{' '}
                                    <span style={{ color: '#168443', fontWeight: 700 }}>
                                      {chg.field === 'price' ? formatMoney(chg.after) : String(chg.after ?? '—')}
                                    </span>
                                  </Typography>
                                ))}
                              </Stack>
                            ) : row.action === 'insert' ? (
                              <Typography variant="caption" color="text.secondary">
                                {row.description} · {formatMoney(row.price)}
                              </Typography>
                            ) : (
                              <Typography variant="caption" color="text.secondary">
                                No changes
                              </Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  No data rows found in this file.
                </Typography>
              )}
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <PortalButton tone="secondary" onClick={closeImportPreview} disabled={importBusy}>
            Cancel
          </PortalButton>
          <PortalButton
            onClick={handleConfirmImport}
            disabled={importBusy || !importPreview || (importPreview.created === 0 && importPreview.updated === 0)}
          >
            {importBusy
              ? 'Importing…'
              : `Confirm Import (${(importPreview?.created || 0) + (importPreview?.updated || 0)} changes)`}
          </PortalButton>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
