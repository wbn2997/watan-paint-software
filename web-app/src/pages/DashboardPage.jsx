import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import DownloadOutlinedIcon from '@mui/icons-material/DownloadOutlined';
import FormatListBulletedOutlinedIcon from '@mui/icons-material/FormatListBulletedOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import PaletteOutlinedIcon from '@mui/icons-material/PaletteOutlined';
import PendingActionsOutlinedIcon from '@mui/icons-material/PendingActionsOutlined';
import PublishOutlinedIcon from '@mui/icons-material/PublishOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';

import { getDashboard } from '../api/catalog.js';
import { getRoleLabel, isAccountsRole, isAdminRole, isSalesRole } from '../auth/permissions.js';
import {
  BrandSystemBarChart,
  SimpleTrendChart,
  StatusDonutChart,
} from '../components/DashboardCharts.jsx';
import { DashboardSkeleton } from '../components/PageSkeletons.jsx';
import { BrandBadge, PortalButton, StatusBadge, SystemTypeBadge } from '../components/PortalUI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { formatDate } from '../utils/format.js';
import './portal.css';

function formatActionLabel(action) {
  if (!action) return 'Event';
  return action
    .replace(/\./g, ' · ')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getEntityPath(entry, isSales) {
  if (!entry?.entity_id) return null;
  if (entry.entity_type === 'tinter' && entry.action !== 'tinter.deleted') {
    return `/tinters/${entry.entity_id}`;
  }
  if (entry.entity_type === 'formula' && entry.action !== 'formula.deleted') {
    return `/formulas/${entry.entity_id}`;
  }
  if (!isSales && entry.entity_type === 'customer') {
    return `/admin/customers/${entry.entity_id}`;
  }
  if (!isSales && entry.entity_type === 'staff') {
    return '/admin/staff';
  }
  return null;
}

function KpiCard({ label, value, Icon, to, action, hint, tone }) {
  return (
    <article
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minHeight: 132,
      }}
    >
      <div className="stat-grid__top">
        <span>{label}</span>
        <span className={`stat-grid__icon${tone ? ` stat-grid__icon--${tone}` : ''}`}>
          <Icon aria-hidden="true" />
        </span>
      </div>
      <strong>{value}</strong>
      {to ? (
        <Link to={to}>{action}</Link>
      ) : hint ? (
        <small>{hint}</small>
      ) : (
        <small>&nbsp;</small>
      )}
    </article>
  );
}

export default function DashboardPage() {
  const { token, user } = useAuth();
  const isAdmin = isAdminRole(user?.role);
  const isAccounts = isAccountsRole(user?.role);
  const isSales = isSalesRole(user?.role);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await getDashboard(token, { days: 30 });
      setData(result);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const kicker = isAdmin ? 'Administrator' : isAccounts ? 'Accounts · Read-only' : 'Sales';
  const title = isSales ? 'Sales Overview' : 'Business Overview';
  const subtitle = isSales
    ? 'Live tinter and formula catalogue overview for your sales desk.'
    : isAccounts
      ? 'Read-only overview of customers, catalogue inventory, formula publishing, and portal activity.'
      : 'Real-time operational overview of customers, tinter catalogue, formulas, and system activity.';

  return (
    <section className="portal-page">
      <div className="portal-page__header">
        <div>
          <p className="portal-page__kicker">{kicker}</p>
          <h2>{title}</h2>
          <p className="portal-page__copy">{subtitle}</p>
        </div>
      </div>

      {error ? (
        <Alert
          severity="error"
          action={
            <PortalButton tone="secondary" size="small" onClick={loadDashboard}>
              Retry
            </PortalButton>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading ? <DashboardSkeleton isSales={isSales} /> : null}

      {!loading && data && isSales ? (
        <>
          <Box
            className="stat-grid"
            sx={{ gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}
          >
            <KpiCard
              label="Available Tinters"
              value={data.active_tinters ?? data.total_tinters}
              Icon={PaletteOutlinedIcon}
              to="/tinters"
              action="Open Tinter Master"
            />
            <KpiCard
              label="Total Formulas"
              value={data.total_formulas}
              Icon={FormatListBulletedOutlinedIcon}
              to="/formulas"
              action="Open Formulas"
            />
            <KpiCard
              label="Published Formulas"
              value={data.published_formulas ?? 0}
              Icon={PublishOutlinedIcon}
              to="/formulas"
              action="Browse published shades"
            />
            <KpiCard
              label="Tinter Brands"
              value={data.tinter_brand_distribution?.length ?? 0}
              Icon={Inventory2OutlinedIcon}
              hint="Active catalogue brands"
              tone="neutral"
            />
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
              gap: 2.5,
              mt: 2.5,
            }}
          >
            <article className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <h3>Tinter Catalogue by Brand &amp; System</h3>
              <p className="muted" style={{ marginBottom: 14 }}>
                Active 1K and 2K tinters grouped by manufacturer brand.
              </p>
              <Box sx={{ flex: 1 }}>
                <BrandSystemBarChart
                  brands={data.tinter_brand_distribution}
                  systems={data.tinter_system_distribution}
                />
              </Box>
            </article>

            <article className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <h3>Formula Creation &amp; Publishing Trends</h3>
              <p className="muted" style={{ marginBottom: 14 }}>
                Formulas created and published in the last 30 days.
              </p>
              <Box sx={{ flex: 1 }}>
                <SimpleTrendChart
                  items={data.formula_trends}
                  series={[
                    { key: 'created', label: 'Created', color: '#20C957' },
                    { key: 'published', label: 'Published', color: '#0B3D25' },
                  ]}
                  emptyText="No formulas created recently."
                />
              </Box>
            </article>
          </Box>

          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
              gap: 2.5,
              mt: 2.5,
            }}
          >
            <article className="panel">
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <h3 style={{ margin: 0 }}>Recently Updated Formulas</h3>
                <Link to="/formulas" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  View All
                </Link>
              </Box>
              {data.recent_formulas.length === 0 ? (
                <p className="empty-state">No formulas have been created yet.</p>
              ) : (
                <Stack spacing={1.1}>
                  {data.recent_formulas.map((formula) => (
                    <Box
                      key={formula.id}
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 1.5,
                        pb: 1,
                        borderBottom: '1px solid #EEF3EF',
                        '&:last-of-type': { borderBottom: 'none', pb: 0 },
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Link to={`/formulas/${formula.id}`} style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                          {formula.name}
                        </Link>
                        <Typography sx={{ fontSize: '0.75rem', color: '#64736A', mt: 0.25 }}>
                          v{formula.version} · {formatDate(formula.created_at)}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexShrink={0}>
                        <SystemTypeBadge type={formula.system_type} />
                        <StatusBadge status={formula.status} />
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              )}
            </article>

            <article className="panel">
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <h3 style={{ margin: 0 }}>Tinter Catalogue Overview</h3>
                <Link to="/tinters" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                  View All
                </Link>
              </Box>
              {data.recent_tinters.length === 0 ? (
                <p className="empty-state">No active tinters available yet.</p>
              ) : (
                <Stack spacing={1.1}>
                  {data.recent_tinters.map((tinter) => (
                    <Box
                      key={tinter.id}
                      sx={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 1.5,
                        pb: 1,
                        borderBottom: '1px solid #EEF3EF',
                        '&:last-of-type': { borderBottom: 'none', pb: 0 },
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Link to={`/tinters/${tinter.id}`} style={{ fontSize: '0.86rem', fontWeight: 600 }}>
                          {tinter.code}
                        </Link>
                        <Typography sx={{ fontSize: '0.76rem', color: '#64736A', mt: 0.2 }} noWrap>
                          {tinter.description || tinter.name}
                        </Typography>
                      </Box>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexShrink={0}>
                        <BrandBadge brand={tinter.brand} />
                        <SystemTypeBadge type={tinter.system_type} />
                      </Stack>
                    </Box>
                  ))}
                </Stack>
              )}
            </article>
          </Box>
        </>
      ) : null}

      {!loading && data && !isSales ? (
        <>
          <Box
            className="stat-grid"
            sx={{ gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' } }}
          >
            <KpiCard
              label="Total Customers"
              value={data.total_customers}
              Icon={GroupsOutlinedIcon}
              to="/admin/customers"
              action="View customers"
            />
            <KpiCard
              label="Active Customers"
              value={data.active_customers}
              Icon={VerifiedUserOutlinedIcon}
              hint="Approved workshop accounts"
            />
            <KpiCard
              label="Pending Approvals"
              value={data.pending_customers}
              Icon={PendingActionsOutlinedIcon}
              to="/admin/customers/pending"
              action={isAdmin ? 'Review registrations' : 'View pending'}
              tone="warning"
            />
            <KpiCard
              label="Total Tinters"
              value={data.total_tinters}
              Icon={PaletteOutlinedIcon}
              to="/tinters"
              action="Open Tinter Master"
            />
            <KpiCard
              label="Active Tinters"
              value={data.active_tinters}
              Icon={CheckCircleOutlineRoundedIcon}
              hint="Available for mixing"
            />
            <KpiCard
              label="Total Formulas"
              value={data.total_formulas}
              Icon={FormatListBulletedOutlinedIcon}
              to="/formulas"
              action="Open Formulas"
            />
            <KpiCard
              label="Published Formulas"
              value={data.published_formulas}
              Icon={PublishOutlinedIcon}
              hint={`${data.draft_formulas ?? 0} draft`}
            />
            <KpiCard
              label="Formula Downloads"
              value={data.total_formula_downloads}
              Icon={DownloadOutlinedIcon}
              hint="Last 30 days"
              tone="neutral"
            />
          </Box>

          {/* Row 1: Customer Status & Tinter Catalogue */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
              gap: 2.5,
              mt: 2.5,
            }}
          >
            <article className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <h3>Customer Approval Status Distribution</h3>
              <p className="muted" style={{ marginBottom: 14 }}>
                Current breakdown across approved, pending, rejected, and blocked accounts.
              </p>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <StatusDonutChart items={data.customer_status_distribution} />
              </Box>
            </article>

            <article className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <h3>Tinter Catalogue by Brand &amp; System</h3>
              <p className="muted" style={{ marginBottom: 14 }}>
                Distribution of 1K and 2K tinters across NUMIX, NCR, and WATAN brands.
              </p>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <BrandSystemBarChart
                  brands={data.tinter_brand_distribution}
                  systems={data.tinter_system_distribution}
                />
              </Box>
            </article>
          </Box>

          {/* Row 2: Formula Analytics — Side by Side */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
              gap: 2.5,
              mt: 2.5,
            }}
          >
            <article className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                  mb: 0.5,
                }}
              >
                <h3 style={{ margin: 0 }}>Formula Creation &amp; Publishing Trends</h3>
                <Typography variant="caption" sx={{ color: '#64736A' }}>
                  {data.total_formulas} total · {data.published_formulas} published
                </Typography>
              </Box>
              <p className="muted" style={{ marginBottom: 14 }}>
                Created and published shade formulas over the last 30 days.
              </p>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                <SimpleTrendChart
                  items={data.formula_trends}
                  series={[
                    { key: 'created', label: 'Created', color: '#20C957' },
                    { key: 'published', label: 'Published', color: '#0B3D25' },
                  ]}
                  emptyText="No formulas created in the last 30 days."
                />
              </Box>
            </article>

            <article className="panel" style={{ display: 'flex', flexDirection: 'column' }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                  mb: 0.5,
                }}
              >
                <h3 style={{ margin: 0 }}>Formula Usage Activity</h3>
                <Typography variant="caption" sx={{ color: '#64736A' }}>
                  {data.total_formula_searches} searches · {data.total_formula_downloads} downloads
                </Typography>
              </Box>
              <p className="muted" style={{ marginBottom: 14 }}>
                Live searches, PDF downloads, and catalogue updates from portal and mobile usage.
              </p>
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
                <SimpleTrendChart
                  items={data.formula_activity}
                  series={[
                    { key: 'searches', label: 'Searches', color: '#0B3D25' },
                    { key: 'downloads', label: 'Downloads', color: '#168443' },
                    { key: 'updates', label: 'Catalogue Updates', color: '#94C9A9' },
                  ]}
                  emptyText="No usage events recorded in the last 30 days."
                />
              </Box>
            </article>
          </Box>

          {/* Row 3: Recent Activity Section */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '1.3fr 1fr' },
              gap: 2.5,
              mt: 2.5,
              alignItems: 'stretch',
            }}
          >
            <article className="panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 1,
                  mb: 1.5,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <HistoryOutlinedIcon sx={{ fontSize: 18, color: '#168443' }} />
                  <h3 style={{ margin: 0 }}>Recent System Activity</h3>
                </Box>
                {isAdmin ? (
                  <Link to="/audit-trail" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    View Audit Trail
                  </Link>
                ) : null}
              </Box>
              {!data.recent_activity?.length ? (
                <p className="empty-state">No audit activity recorded yet.</p>
              ) : (
                <Stack spacing={1.15}>
                  {data.recent_activity.slice(0, 7).map((entry) => {
                    const entityPath = getEntityPath(entry, isSales);
                    return (
                      <Box
                        key={entry.id}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'flex-start',
                          gap: 1.5,
                          pb: 1.1,
                          borderBottom: '1px solid #EEF3EF',
                          '&:last-of-type': { borderBottom: 'none', pb: 0 },
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Typography sx={{ fontSize: '0.84rem', fontWeight: 600, color: '#172B20' }}>
                            {formatActionLabel(entry.action)}
                            {entry.entity_name ? (
                              <>
                                {' — '}
                                {entityPath ? (
                                  <Link to={entityPath}>{entry.entity_name}</Link>
                                ) : (
                                  <span>{entry.entity_name}</span>
                                )}
                              </>
                            ) : null}
                          </Typography>
                          <Typography sx={{ fontSize: '0.75rem', color: '#64736A', mt: 0.25 }}>
                            {entry.actor_name} ({getRoleLabel(entry.actor_role)}) ·{' '}
                            {formatDate(entry.created_at)}
                          </Typography>
                        </Box>
                        <Chip
                          size="small"
                          label={entry.result === 'failure' ? 'Failed' : 'Success'}
                          sx={{
                            height: 22,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            bgcolor: entry.result === 'failure' ? '#FEECEC' : '#EBF7EF',
                            color: entry.result === 'failure' ? '#B42318' : '#168443',
                            flexShrink: 0,
                          }}
                        />
                      </Box>
                    );
                  })}
                </Stack>
              )}
            </article>

            <Stack spacing={2.5} sx={{ height: '100%' }}>
              <article className="panel">
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1.5,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <GroupsOutlinedIcon sx={{ fontSize: 18, color: '#168443' }} />
                    <h3 style={{ margin: 0 }}>Recent Customer Registrations</h3>
                  </Box>
                  <Link to="/admin/customers" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    View All
                  </Link>
                </Box>
                {data.recent_customers.length === 0 ? (
                  <p className="empty-state">No customer registrations yet.</p>
                ) : (
                  <Stack spacing={1.15}>
                    {data.recent_customers.slice(0, 5).map((customer) => (
                      <Box
                        key={customer.id}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1.5,
                          pb: 1.1,
                          borderBottom: '1px solid #EEF3EF',
                          '&:last-of-type': { borderBottom: 'none', pb: 0 },
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Link
                            to={`/admin/customers/${customer.id}`}
                            style={{ fontSize: '0.85rem', fontWeight: 600 }}
                          >
                            {customer.business_name}
                          </Link>
                          <Typography sx={{ fontSize: '0.75rem', color: '#64736A', mt: 0.25 }}>
                            {formatDate(customer.created_at)}
                          </Typography>
                        </Box>
                        <StatusBadge status={customer.status} />
                      </Box>
                    ))}
                  </Stack>
                )}
              </article>

              <article className="panel" style={{ flex: 1 }}>
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1.5,
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FormatListBulletedOutlinedIcon sx={{ fontSize: 18, color: '#168443' }} />
                    <h3 style={{ margin: 0 }}>Recently Created Formulas</h3>
                  </Box>
                  <Link to="/formulas" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    View All
                  </Link>
                </Box>
                {data.recent_formulas.length === 0 ? (
                  <p className="empty-state">No formulas created yet.</p>
                ) : (
                  <Stack spacing={1.15}>
                    {data.recent_formulas.slice(0, 5).map((formula) => (
                      <Box
                        key={formula.id}
                        sx={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1.5,
                          pb: 1.1,
                          borderBottom: '1px solid #EEF3EF',
                          '&:last-of-type': { borderBottom: 'none', pb: 0 },
                        }}
                      >
                        <Box sx={{ minWidth: 0 }}>
                          <Link
                            to={`/formulas/${formula.id}`}
                            style={{ fontSize: '0.85rem', fontWeight: 600 }}
                          >
                            {formula.name}
                          </Link>
                          <Typography sx={{ fontSize: '0.75rem', color: '#64736A', mt: 0.25 }}>
                            v{formula.version} · {formatDate(formula.created_at)}
                          </Typography>
                        </Box>
                        <Stack direction="row" spacing={0.75} alignItems="center" flexShrink={0}>
                          <SystemTypeBadge type={formula.system_type} />
                          <StatusBadge status={formula.status} />
                        </Stack>
                      </Box>
                    ))}
                  </Stack>
                )}
              </article>
            </Stack>
          </Box>
        </>
      ) : null}
    </section>
  );
}
