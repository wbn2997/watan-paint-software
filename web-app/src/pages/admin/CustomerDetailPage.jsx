import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import CancelOutlinedIcon from '@mui/icons-material/CancelOutlined';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import LockOpenOutlinedIcon from '@mui/icons-material/LockOpenOutlined';

import {
  approveCustomer,
  blockCustomer,
  getCustomer,
  getSalesCustomer,
  rejectCustomer,
  unblockCustomer,
} from '../../api/customers.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { DetailSkeleton } from '../../components/PageSkeletons.jsx';
import { getPortalInitials, PortalButton, StatusBadge } from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/format.js';

export default function CustomerDetailPage({ salesView = false }) {
  const { customerId } = useParams();
  const { token, user } = useAuth();
  const isAdmin = user?.role === 'admin' && !salesView;
  const [customer, setCustomer] = useState(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const load = async () => {
    setLoading(true);
    setCustomer(null);
    setError('');
    try {
      setCustomer(salesView ? await getSalesCustomer(token, customerId) : await getCustomer(token, customerId));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [customerId, token, salesView]);

  const runAction = async (action, successMessage) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await action();
      setCustomer(updated);
      setReason('');
      setConfirm(null);
      setNotice(successMessage);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  const canApprove = customer && customer.status !== 'approved' && customer.status !== 'blocked';
  const canReject = customer && customer.status !== 'approved' && customer.status !== 'rejected';
  const canBlock = customer && customer.status === 'approved';
  const canUnblock = customer && customer.status === 'blocked';

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 960 }}>
      <Box>
        <PortalButton
          tone="ghost"
          size="small"
          component={Link}
          to={salesView ? '/sales/customers' : '/admin/customers'}
          startIcon={<ArrowBackRoundedIcon />}
          sx={{ px: 1, ml: -1, color: '#52635a' }}
        >
          Back to Customers
        </PortalButton>
      </Box>

      {error ? <Alert severity="error">{error}</Alert> : null}
      {notice ? <Alert severity="success">{notice}</Alert> : null}

      {customer ? (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                flexWrap: 'wrap',
              }}
            >
              <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0 }}>
                <Avatar
                  sx={{
                    width: 52,
                    height: 52,
                    bgcolor: '#edf7f0',
                    color: '#0b3d25',
                    border: '1px solid #cce3d2',
                    fontWeight: 700,
                    fontSize: '1.1rem',
                  }}
                >
                  {getPortalInitials(customer.business_name || customer.full_name)}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="overline" sx={{ color: '#168443', fontWeight: 700, letterSpacing: '0.1em' }}>
                    Customer Account
                  </Typography>
                  <Typography variant="h4" noWrap>
                    {customer.business_name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {customer.full_name}
                    {customer.created_at ? ` · Registered ${formatDate(customer.created_at)}` : ''}
                  </Typography>
                </Box>
              </Stack>
              <StatusBadge status={customer.status} />
            </Box>

            <Divider sx={{ my: 2.5 }} />

            <Typography
              variant="subtitle2"
              sx={{ color: '#0b3d25', fontWeight: 700, mb: 1.5, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.06em' }}
            >
              Workshop &amp; Contact Information
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              <InfoTile label="Full Name" value={customer.full_name} />
              <InfoTile label="Workshop / Business" value={customer.business_name} />
              <InfoTile label="Email Address" value={customer.email} />
              <InfoTile label="Mobile Number" value={customer.mobile} />
              <InfoTile label="Account Status" value={<StatusBadge status={customer.status} />} />
              <InfoTile label="Registration Date" value={formatDate(customer.created_at)} />
            </Box>

            {customer.rejection_reason ? (
              <Alert severity="error" sx={{ mt: 2 }}>
                <strong>Rejection reason:</strong> {customer.rejection_reason}
              </Alert>
            ) : null}
          </Paper>

          {isAdmin ? (
            <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
              <Stack spacing={2}>
                <Box>
                  <Typography
                    variant="subtitle2"
                    sx={{ color: '#0b3d25', fontWeight: 700, textTransform: 'uppercase', fontSize: '0.75rem', letterSpacing: '0.06em' }}
                  >
                    Approval &amp; Account Actions
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    {canApprove && canReject
                      ? 'Review this registration and either approve access or reject with a reason.'
                      : canBlock
                        ? 'This customer is approved and can access the mobile app. You can block the account if needed.'
                        : canUnblock
                          ? 'This customer account is blocked. Unblock to restore access.'
                          : 'This registration was rejected. You can approve it to grant access.'}
                  </Typography>
                </Box>

                {canReject ? (
                  <TextField
                    label="Rejection Reason"
                    multiline
                    minRows={2}
                    maxRows={4}
                    fullWidth
                    size="small"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="Enter a clear reason (at least 3 characters) to enable rejection"
                    helperText="Required only when rejecting this registration."
                  />
                ) : null}

                <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
                  {canApprove ? (
                    <PortalButton
                      type="button"
                      startIcon={<CheckCircleOutlineRoundedIcon />}
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: 'Approve Customer',
                          message: `Approve ${customer.business_name} (${customer.full_name})? They will gain access to the WATAN mobile app.`,
                          confirmLabel: 'Approve Customer',
                          action: () => approveCustomer(token, customer.id),
                          successMessage: `${customer.business_name} has been approved.`,
                        })
                      }
                    >
                      Approve Customer
                    </PortalButton>
                  ) : null}
                  {canReject ? (
                    <PortalButton
                      tone="danger"
                      type="button"
                      startIcon={<CancelOutlinedIcon />}
                      disabled={busy || reason.trim().length < 3}
                      onClick={() =>
                        setConfirm({
                          title: 'Reject Customer',
                          message: `Reject ${customer.business_name} with reason "${reason.trim()}"?`,
                          confirmLabel: 'Reject Customer',
                          action: () => rejectCustomer(token, customer.id, reason.trim()),
                          successMessage: `${customer.business_name} has been rejected.`,
                          danger: true,
                        })
                      }
                    >
                      Reject Customer
                    </PortalButton>
                  ) : null}
                  {canBlock ? (
                    <PortalButton
                      tone="danger"
                      type="button"
                      startIcon={<BlockOutlinedIcon />}
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: 'Block Customer',
                          message: `Block ${customer.business_name}? They will immediately lose access to the mobile app.`,
                          confirmLabel: 'Block Customer',
                          action: () => blockCustomer(token, customer.id),
                          successMessage: `${customer.business_name} has been blocked.`,
                          danger: true,
                        })
                      }
                    >
                      Block Account
                    </PortalButton>
                  ) : null}
                  {canUnblock ? (
                    <PortalButton
                      type="button"
                      startIcon={<LockOpenOutlinedIcon />}
                      disabled={busy}
                      onClick={() =>
                        setConfirm({
                          title: 'Unblock Customer',
                          message: `Unblock ${customer.business_name} and restore mobile app access?`,
                          confirmLabel: 'Unblock Customer',
                          action: () => unblockCustomer(token, customer.id),
                          successMessage: `${customer.business_name} has been unblocked.`,
                        })
                      }
                    >
                      Unblock Account
                    </PortalButton>
                  ) : null}
                </Stack>
              </Stack>
            </Paper>
          ) : (
            <Alert severity="info">
              {user?.role === 'accounts'
                ? 'Accounts role has read-only access to customer records.'
                : 'You have read-only access to this customer record.'}
            </Alert>
          )}
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel || 'Confirm'}
        danger={confirm?.danger}
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={() => runAction(confirm.action, confirm.successMessage)}
      />
    </Stack>
  );
}

function InfoTile({ label, value }) {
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
      <Typography component="div" sx={{ fontWeight: 600, color: '#172b20', wordBreak: 'break-word' }}>
        {value}
      </Typography>
    </Box>
  );
}
