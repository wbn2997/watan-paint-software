import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import LockResetRoundedIcon from '@mui/icons-material/LockResetRounded';

import {
  activateStaff,
  createStaff,
  deactivateStaff,
  deleteStaff,
  listStaff,
  resetStaffPassword,
  updateStaff,
} from '../../api/staff.js';
import { TableSkeleton } from '../../components/PageSkeletons.jsx';
import PasswordField from '../../components/PasswordField.jsx';
import { DataTable, PortalButton, PortalIconButton, StatusBadge } from '../../components/PortalUI.jsx';
import { canMutate, getRoleLabel } from '../../auth/permissions.js';
import { useAuth } from '../../context/AuthContext.jsx';
import '../portal.css';

const EMPTY_CREATE = {
  full_name: '',
  email: '',
  role: 'sales',
  password: '',
};

function statusLabel(status) {
  return status === 'approved' ? 'Active' : 'Inactive';
}

export default function StaffPage() {
  const { token, user } = useAuth();
  const isAdmin = canMutate(user?.role);
  const [staff, setStaff] = useState([]);
  const [error, setError] = useState('');
  const [modalError, setModalError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);

  const [editingId, setEditingId] = useState('');
  const [editForm, setEditForm] = useState({ full_name: '', email: '', role: 'sales' });

  const [resetId, setResetId] = useState('');
  const [resetName, setResetName] = useState('');
  const [resetPassword, setResetPassword] = useState('');

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadStaff = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await listStaff(token);
      setStaff(result.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStaff();
  }, [token]);

  const openCreateModal = () => {
    setCreateForm(EMPTY_CREATE);
    setModalError('');
    setCreateOpen(true);
  };

  const closeCreateModal = () => {
    if (saving) return;
    setCreateOpen(false);
    setModalError('');
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    setSaving(true);
    setModalError('');
    setNotice('');
    try {
      const result = await createStaff(token, {
        full_name: createForm.full_name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        invitation: false,
        role: createForm.role,
      });
      setCreateForm(EMPTY_CREATE);
      setCreateOpen(false);
      const createdRoleLabel = getRoleLabel(result.user.role);
      setNotice(`${createdRoleLabel} account created.`);
      await loadStaff();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (member) => {
    setEditingId(member.id);
    setEditForm({ full_name: member.full_name, email: member.email, role: member.role });
    setModalError('');
    setNotice('');
  };

  const handleEdit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setModalError('');
    try {
      await updateStaff(token, editingId, {
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim(),
        role: editForm.role,
      });
      setEditingId('');
      setNotice('Staff account updated.');
      await loadStaff();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusClick = (member) => {
    if (member.status === 'approved') {
      setDeactivateTarget(member);
      setModalError('');
      return;
    }
    handleActivate(member);
  };

  const handleActivate = async (member) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await activateStaff(token, member.id);
      setNotice(`${member.full_name} is now active.`);
      await loadStaff();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setSaving(true);
    setModalError('');
    setNotice('');
    try {
      await deactivateStaff(token, deactivateTarget.id);
      const name = deactivateTarget.full_name;
      setDeactivateTarget(null);
      setNotice(`${name} is now inactive.`);
      await loadStaff();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    setModalError('');
    setNotice('');
    try {
      await deleteStaff(token, deleteTarget.id);
      const name = deleteTarget.full_name;
      setDeleteTarget(null);
      setNotice(`${name} has been deleted.`);
      await loadStaff();
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const startReset = (member) => {
    setResetId(member.id);
    setResetName(member.full_name);
    setResetPassword('');
    setModalError('');
  };

  const handleReset = async (event) => {
    event.preventDefault();
    setSaving(true);
    setModalError('');
    try {
      await resetStaffPassword(token, resetId, {
        password: resetPassword,
        invitation: false,
      });
      setResetId('');
      setResetName('');
      setResetPassword('');
      setNotice('Password reset.');
    } catch (err) {
      setModalError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="portal-page">
      <div className="portal-page__header">
        <div>
          <p className="portal-page__kicker">{isAdmin ? 'Admin' : 'Accounts · Read-only'}</p>
          <h2>Manage Staff Users</h2>
          <p className="portal-page__copy">
            {isAdmin
              ? 'Create and manage Accounts and Sales staff accounts. Admin accounts are provisioned securely and protected.'
              : 'View-only directory of WATAN staff accounts.'}
          </p>
        </div>
        {isAdmin ? (
          <PortalButton startIcon={<AddOutlinedIcon />} onClick={openCreateModal}>
            Add User
          </PortalButton>
        ) : null}
      </div>

      {error ? <Alert severity="error">{error}</Alert> : null}
      {notice ? <Alert severity="success">{notice}</Alert> : null}

      {loading ? <TableSkeleton rows={4} /> : null}
      {!loading ? (
        <DataTable aria-label="Staff accounts">
          {staff.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Account Status</th>
                  {isAdmin ? <th style={{ textAlign: 'right' }}>Actions</th> : null}
                </tr>
              </thead>
              <tbody>
                {staff.map((member) => (
                  <tr key={member.id}>
                    <td style={{ fontWeight: 600 }}>{member.full_name}</td>
                    <td>{member.email}</td>
                    <td className="staff-role">{getRoleLabel(member.role)}</td>
                    <td>
                      <StatusBadge status={member.status} label={statusLabel(member.status)} />
                    </td>
                    {isAdmin ? (
                      <td style={{ textAlign: 'right' }}>
                        {member.role !== 'admin' ? (
                          <div className="portal-icon-actions">
                            <PortalIconButton label="Edit staff user" onClick={() => startEdit(member)}>
                              <EditOutlinedIcon />
                            </PortalIconButton>
                            <PortalIconButton label="Reset staff password" onClick={() => startReset(member)}>
                              <LockResetRoundedIcon />
                            </PortalIconButton>
                            <PortalIconButton
                              type="button"
                              tone={member.status === 'approved' ? 'danger' : 'primary'}
                              label={member.status === 'approved' ? 'Deactivate staff user' : 'Activate staff user'}
                              onClick={() => handleStatusClick(member)}
                              disabled={saving}
                            >
                              {member.status === 'approved' ? <BlockOutlinedIcon /> : <CheckCircleOutlineRoundedIcon />}
                            </PortalIconButton>
                            <PortalIconButton
                              type="button"
                              tone="danger"
                              label="Delete staff user"
                              onClick={() => {
                                setDeleteTarget(member);
                                setModalError('');
                              }}
                              disabled={saving}
                            >
                              <DeleteOutlineRoundedIcon />
                            </PortalIconButton>
                          </div>
                        ) : (
                          <span className="portal-page__copy">Provisioned Admin</span>
                        )}
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="empty-state">No staff users found.</p>
          )}
        </DataTable>
      ) : null}

      {/* Add User Modal */}
      <Dialog open={createOpen} onClose={closeCreateModal} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleCreate}>
          <DialogTitle>Add User</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {modalError ? <Alert severity="error">{modalError}</Alert> : null}
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
                <TextField
                  size="small"
                  label="Full Name"
                  value={createForm.full_name}
                  onChange={(event) =>
                    setCreateForm((current) => ({ ...current, full_name: event.target.value }))
                  }
                  required
                  autoFocus
                />
                <TextField
                  size="small"
                  label="Email"
                  type="email"
                  value={createForm.email}
                  onChange={(event) =>
                    setCreateForm((current) => ({ ...current, email: event.target.value }))
                  }
                  required
                />
                <TextField
                  select
                  size="small"
                  label="Role"
                  value={createForm.role}
                  onChange={(event) =>
                    setCreateForm((current) => ({ ...current, role: event.target.value }))
                  }
                  required
                >
                  <MenuItem value="accounts">Accounts</MenuItem>
                  <MenuItem value="sales">Sales</MenuItem>
                </TextField>
                <TextField size="small" label="Account Status" value="Active" InputProps={{ readOnly: true }} />
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: '#52635a', fontWeight: 600, display: 'block', mb: 0.5 }}>
                  Password *
                </Typography>
                <PasswordField
                  value={createForm.password}
                  onChange={(event) =>
                    setCreateForm((current) => ({ ...current, password: event.target.value }))
                  }
                  autoComplete="new-password"
                  required
                />
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <PortalButton tone="secondary" onClick={closeCreateModal} disabled={saving}>
              Cancel
            </PortalButton>
            <PortalButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Add User'}
            </PortalButton>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Edit Staff User Modal */}
      <Dialog open={Boolean(editingId)} onClose={() => (!saving ? setEditingId('') : undefined)} maxWidth="sm" fullWidth>
        <Box component="form" onSubmit={handleEdit}>
          <DialogTitle>Edit Staff User</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {modalError ? <Alert severity="error">{modalError}</Alert> : null}
              <TextField
                size="small"
                label="Full Name"
                value={editForm.full_name}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, full_name: event.target.value }))
                }
                required
                autoFocus
              />
              <TextField
                size="small"
                label="Email"
                type="email"
                value={editForm.email}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, email: event.target.value }))
                }
                required
              />
              <TextField
                select
                size="small"
                label="Role"
                value={editForm.role}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, role: event.target.value }))
                }
                required
              >
                <MenuItem value="accounts">Accounts</MenuItem>
                <MenuItem value="sales">Sales</MenuItem>
              </TextField>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <PortalButton tone="secondary" onClick={() => setEditingId('')} disabled={saving}>
              Cancel
            </PortalButton>
            <PortalButton type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </PortalButton>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Reset Staff Password Modal */}
      <Dialog open={Boolean(resetId)} onClose={() => (!saving ? setResetId('') : undefined)} maxWidth="xs" fullWidth>
        <Box component="form" onSubmit={handleReset}>
          <DialogTitle>Reset Password{resetName ? ` — ${resetName}` : ''}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 1 }}>
              {modalError ? <Alert severity="error">{modalError}</Alert> : null}
              <Box>
                <Typography variant="caption" sx={{ color: '#52635a', fontWeight: 600, display: 'block', mb: 0.5 }}>
                  New Password *
                </Typography>
                <PasswordField
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.target.value)}
                  autoComplete="new-password"
                  required
                />
              </Box>
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2.5 }}>
            <PortalButton tone="secondary" onClick={() => setResetId('')} disabled={saving}>
              Cancel
            </PortalButton>
            <PortalButton type="submit" disabled={saving}>
              {saving ? 'Resetting…' : 'Reset Password'}
            </PortalButton>
          </DialogActions>
        </Box>
      </Dialog>

      {/* Deactivate Staff Confirmation Modal */}
      <Dialog
        open={Boolean(deactivateTarget)}
        onClose={() => (!saving ? setDeactivateTarget(null) : undefined)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Deactivate Staff User</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            {modalError ? <Alert severity="error">{modalError}</Alert> : null}
            <Typography variant="body2" color="text.secondary">
              Are you sure you want to deactivate{' '}
              <Box component="span" sx={{ fontWeight: 700, color: '#172b20' }}>
                {deactivateTarget?.full_name}
              </Box>{' '}
              ({deactivateTarget?.email})? They will no longer be able to sign in until reactivated.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <PortalButton tone="secondary" onClick={() => setDeactivateTarget(null)} disabled={saving}>
            Cancel
          </PortalButton>
          <PortalButton tone="dangerPrimary" onClick={handleConfirmDeactivate} disabled={saving}>
            {saving ? 'Deactivating…' : 'Deactivate'}
          </PortalButton>
        </DialogActions>
      </Dialog>

      {/* Delete Staff Confirmation Modal */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => (!saving ? setDeleteTarget(null) : undefined)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete Staff User</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            {modalError ? <Alert severity="error">{modalError}</Alert> : null}
            <Typography variant="body2" color="text.secondary">
              Are you sure you want to permanently delete{' '}
              <Box component="span" sx={{ fontWeight: 700, color: '#172b20' }}>
                {deleteTarget?.full_name}
              </Box>{' '}
              ({deleteTarget?.email})? This action cannot be undone.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <PortalButton tone="secondary" onClick={() => setDeleteTarget(null)} disabled={saving}>
            Cancel
          </PortalButton>
          <PortalButton tone="dangerPrimary" onClick={handleConfirmDelete} disabled={saving}>
            {saving ? 'Deleting…' : 'Delete User'}
          </PortalButton>
        </DialogActions>
      </Dialog>
    </section>
  );
}
