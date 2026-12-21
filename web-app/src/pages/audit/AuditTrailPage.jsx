import { useCallback, useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowDownwardRoundedIcon from '@mui/icons-material/ArrowDownwardRounded';
import ArrowUpwardRoundedIcon from '@mui/icons-material/ArrowUpwardRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';

import { exportAuditLogs, listAuditLogs } from '../../api/audit.js';
import { getRoleLabel, isAdminRole } from '../../auth/permissions.js';
import { TableSkeleton } from '../../components/PageSkeletons.jsx';
import {
  DataTable,
  PortalButton,
  PortalIconButton,
} from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/format.js';
import '../portal.css';

const MODULE_LABELS = {
  auth: 'Authentication',
  staff: 'Staff',
  customers: 'Customers',
  tinters: 'Tinter Master',
  formulas: 'Formulas',
  security: 'Security',
  audit: 'Audit Trail',
};

function formatModuleLabel(mod) {
  return MODULE_LABELS[mod] || (mod ? mod.charAt(0).toUpperCase() + mod.slice(1) : 'System');
}

function formatActionLabel(action) {
  if (!action) return '—';
  return action
    .replace(/\./g, ' · ')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatFieldName(key) {
  return String(key)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function formatValue(val) {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function ResultChip({ result }) {
  const isFailure = result === 'failure';
  return (
    <Chip
      size="small"
      label={isFailure ? 'Failure' : 'Success'}
      sx={{
        height: 24,
        fontSize: '0.73rem',
        fontWeight: 700,
        bgcolor: isFailure ? '#FEECEC' : '#EBF7EF',
        color: isFailure ? '#B42318' : '#168443',
      }}
    />
  );
}

function DiffComparison({ previousValues, newValues }) {
  const keys = useMemo(() => {
    const set = new Set([
      ...Object.keys(previousValues || {}),
      ...Object.keys(newValues || {}),
    ]);
    return Array.from(set);
  }, [previousValues, newValues]);

  if (keys.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        No field-level changes recorded for this event.
      </Typography>
    );
  }

  return (
    <Box
      sx={{
        border: '1px solid #E2EAE3',
        borderRadius: '10px',
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '1.1fr 1fr 1fr',
          bgcolor: '#F5F8F5',
          px: 1.5,
          py: 1,
          borderBottom: '1px solid #E2EAE3',
          fontSize: '0.72rem',
          fontWeight: 700,
          color: '#52635A',
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
        }}
      >
        <span>Field</span>
        <span>Before</span>
        <span>After</span>
      </Box>
      {keys.map((key) => {
        const before = previousValues ? previousValues[key] : undefined;
        const after = newValues ? newValues[key] : undefined;
        const changed =
          previousValues &&
          newValues &&
          formatValue(before) !== formatValue(after);
        return (
          <Box
            key={key}
            sx={{
              display: 'grid',
              gridTemplateColumns: '1.1fr 1fr 1fr',
              gap: 1,
              px: 1.5,
              py: 1,
              borderBottom: '1px solid #EEF3EF',
              bgcolor: changed ? '#F8FCF9' : '#FFFFFF',
              '&:last-of-type': { borderBottom: 'none' },
              fontSize: '0.82rem',
            }}
          >
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: '#172B20' }}>
              {formatFieldName(key)}
            </Typography>
            <Typography
              sx={{
                fontSize: '0.8rem',
                color: changed ? '#B42318' : '#64736A',
                wordBreak: 'break-word',
              }}
            >
              {formatValue(before)}
            </Typography>
            <Typography
              sx={{
                fontSize: '0.8rem',
                color: changed ? '#168443' : '#172B20',
                fontWeight: changed ? 600 : 400,
                wordBreak: 'break-word',
              }}
            >
              {formatValue(after)}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}

export default function AuditTrailPage() {
  const { token, user } = useAuth();
  const isAdmin = isAdminRole(user?.role);

  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [selectedRecord, setSelectedRecord] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listAuditLogs(token, {
        sort_dir: sortDir,
        page,
        page_size: pageSize,
      });
      setResponse(data);
    } catch (err) {
      setError(err.message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [token, sortDir, page, pageSize]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleExport = async () => {
    setExporting(true);
    setError('');
    try {
      await exportAuditLogs(token, { sort_dir: sortDir });
    } catch (err) {
      setError(err.message || 'Failed to export audit logs.');
    } finally {
      setExporting(false);
    }
  };

  const items = response?.items || [];
  const total = response?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section className="portal-page">
      <div className="portal-page__header" style={{ alignItems: 'flex-end', gap: 16 }}>
        <div>
          <p className="portal-page__kicker">{isAdmin ? 'Admin · Immutable Log' : 'Accounts · Read-only'}</p>
          <h2>Audit Trail</h2>
          <p className="portal-page__copy">
            Append-only record of authentication, staff, customer approval, tinter, formula, and
            security events across the WATAN platform.
          </p>
        </div>

        <Stack direction="row" spacing={1.25} flexWrap="wrap">
          <PortalButton
            tone="secondary"
            startIcon={<RefreshRoundedIcon />}
            onClick={loadLogs}
            disabled={loading}
          >
            Refresh
          </PortalButton>
          <PortalButton
            startIcon={<DownloadOutlinedIcon />}
            onClick={handleExport}
            disabled={exporting || loading}
          >
            {exporting ? 'Exporting…' : 'Export CSV'}
          </PortalButton>
        </Stack>
      </div>

      {error ? (
        <Alert
          severity="error"
          action={
            <PortalButton tone="secondary" size="small" onClick={loadLogs}>
              Retry
            </PortalButton>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading ? <TableSkeleton rows={8} /> : null}

      {!loading ? (
        <>
          <DataTable aria-label="Audit trail events">
            {items.length > 0 ? (
              <table>
                <thead>
                  <tr>
                    <th>
                      <Box
                        component="button"
                        type="button"
                        onClick={() => {
                          setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
                          setPage(1);
                        }}
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 0.5,
                          border: 'none',
                          bgcolor: 'transparent',
                          cursor: 'pointer',
                          p: 0,
                          font: 'inherit',
                          fontWeight: 700,
                          color: 'inherit',
                          textTransform: 'inherit',
                          letterSpacing: 'inherit',
                        }}
                      >
                        Timestamp
                        {sortDir === 'desc' ? (
                          <ArrowDownwardRoundedIcon sx={{ fontSize: 14 }} />
                        ) : (
                          <ArrowUpwardRoundedIcon sx={{ fontSize: 14 }} />
                        )}
                      </Box>
                    </th>
                    <th>User</th>
                    <th>Role</th>
                    <th>Action</th>
                    <th>Module</th>
                    <th>Record / Entity</th>
                    <th>Result</th>
                    <th>IP Address</th>
                    <th style={{ textAlign: 'right' }}>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((record) => (
                    <tr key={record.id}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem', color: '#52635A' }}>
                        {formatDate(record.created_at)}
                      </td>
                      <td style={{ fontWeight: 600 }}>{record.actor_name}</td>
                      <td>{getRoleLabel(record.actor_role)}</td>
                      <td style={{ fontWeight: 500 }}>{formatActionLabel(record.action)}</td>
                      <td>
                        <Chip
                          size="small"
                          label={formatModuleLabel(record.module)}
                          sx={{
                            height: 22,
                            fontSize: '0.72rem',
                            fontWeight: 600,
                            bgcolor: '#F1F5F2',
                            color: '#172B20',
                          }}
                        />
                      </td>
                      <td>{record.entity_name || record.entity_id || '—'}</td>
                      <td>
                        <ResultChip result={record.result} />
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#52635A' }}>
                        {record.ip_address || '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <PortalIconButton
                          label="Inspect audit event"
                          onClick={() => setSelectedRecord(record)}
                        >
                          <VisibilityOutlinedIcon />
                        </PortalIconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="empty-state">No audit events have been recorded yet.</p>
            )}
          </DataTable>

          {/* Pagination Footer */}
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1.5,
              mt: 1,
            }}
          >
            <Typography variant="body2" sx={{ color: '#64736A' }}>
              Showing {items.length === 0 ? 0 : (page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, total)} of {total} events
            </Typography>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <TextField
                select
                size="small"
                label="Rows"
                value={pageSize}
                onChange={(event) => {
                  setPageSize(Number(event.target.value));
                  setPage(1);
                }}
                sx={{ width: 92, bgcolor: '#FFFFFF' }}
              >
                {[15, 25, 50, 100].map((n) => (
                  <MenuItem key={n} value={n}>
                    {n}
                  </MenuItem>
                ))}
              </TextField>
              <PortalButton
                tone="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </PortalButton>
              <Typography variant="body2" sx={{ color: '#172B20', fontWeight: 600 }}>
                {page} / {totalPages}
              </Typography>
              <PortalButton
                tone="secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </PortalButton>
            </Stack>
          </Box>
        </>
      ) : null}

      {/* Audit Event Details Drawer */}
      <Drawer
        anchor="right"
        open={Boolean(selectedRecord)}
        onClose={() => setSelectedRecord(null)}
        PaperProps={{
          sx: {
            width: { xs: '100%', sm: 520 },
            p: 3,
            bgcolor: '#FFFFFF',
          },
        }}
      >
        {selectedRecord ? (
          <Stack spacing={2.5}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
              <Box>
                <Typography variant="overline" sx={{ color: '#168443', fontWeight: 700 }}>
                  {formatModuleLabel(selectedRecord.module)}
                </Typography>
                <Typography variant="h6" sx={{ color: '#0B3D25', fontWeight: 700, lineHeight: 1.25 }}>
                  {formatActionLabel(selectedRecord.action)}
                </Typography>
              </Box>
              <IconButton onClick={() => setSelectedRecord(null)} aria-label="Close details">
                <CloseRoundedIcon />
              </IconButton>
            </Box>

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
              <ResultChip result={selectedRecord.result} />
              <Typography variant="caption" sx={{ color: '#64736A' }}>
                {formatDate(selectedRecord.created_at)}
              </Typography>
            </Box>

            <Divider />

            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 1.5,
              }}
            >
              <Box>
                <Typography variant="caption" sx={{ color: '#64736A', display: 'block' }}>
                  Actor
                </Typography>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: '#172B20' }}>
                  {selectedRecord.actor_name}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: '#64736A', display: 'block' }}>
                  Role
                </Typography>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: '#172B20' }}>
                  {getRoleLabel(selectedRecord.actor_role)}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: '#64736A', display: 'block' }}>
                  Entity
                </Typography>
                <Typography sx={{ fontSize: '0.88rem', fontWeight: 600, color: '#172B20' }}>
                  {selectedRecord.entity_name || selectedRecord.entity_id || '—'}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: '#64736A', display: 'block' }}>
                  IP Address
                </Typography>
                <Typography sx={{ fontSize: '0.86rem', fontFamily: 'monospace', color: '#172B20' }}>
                  {selectedRecord.ip_address || '—'}
                </Typography>
              </Box>
              <Box sx={{ gridColumn: '1 / -1' }}>
                <Typography variant="caption" sx={{ color: '#64736A', display: 'block' }}>
                  Event ID
                </Typography>
                <Typography sx={{ fontSize: '0.8rem', fontFamily: 'monospace', color: '#52635A', wordBreak: 'break-all' }}>
                  {selectedRecord.id}
                </Typography>
              </Box>
              <Box sx={{ gridColumn: '1 / -1' }}>
                <Typography variant="caption" sx={{ color: '#64736A', display: 'block' }}>
                  Request ID
                </Typography>
                <Typography sx={{ fontSize: '0.8rem', fontFamily: 'monospace', color: '#52635A', wordBreak: 'break-all' }}>
                  {selectedRecord.request_id || '—'}
                </Typography>
              </Box>
            </Box>

            <Divider />

            <Box>
              <Typography variant="subtitle2" sx={{ color: '#0B3D25', fontWeight: 700, mb: 1 }}>
                Before &amp; After Changes
              </Typography>
              <DiffComparison
                previousValues={selectedRecord.previous_values}
                newValues={selectedRecord.new_values}
              />
            </Box>

            {selectedRecord.metadata && Object.keys(selectedRecord.metadata).length > 0 ? (
              <Box>
                <Typography variant="subtitle2" sx={{ color: '#0B3D25', fontWeight: 700, mb: 1 }}>
                  Additional Metadata
                </Typography>
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '10px',
                    bgcolor: '#F5F8F5',
                    border: '1px solid #E2EAE3',
                  }}
                >
                  <Stack spacing={0.75}>
                    {Object.entries(selectedRecord.metadata).map(([k, v]) => (
                      <Box
                        key={k}
                        sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, fontSize: '0.82rem' }}
                      >
                        <span style={{ color: '#64736A', fontWeight: 600 }}>{formatFieldName(k)}</span>
                        <span style={{ color: '#172B20', textAlign: 'right', wordBreak: 'break-word' }}>
                          {formatValue(v)}
                        </span>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Box>
            ) : null}
          </Stack>
        ) : null}
      </Drawer>
    </section>
  );
}
