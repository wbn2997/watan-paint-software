import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AddOutlinedIcon from '@mui/icons-material/AddOutlined';
import Chip from '@mui/material/Chip';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';

import { deleteFormula, duplicateFormula, listFormulas } from '../../api/catalog.js';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { TableSkeleton } from '../../components/PageSkeletons.jsx';
import {
  DataTable,
  PortalButton,
  PortalIconButton,
  SearchField,
  SearchFilters,
  StatusBadge,
} from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate, formatNumber } from '../../utils/format.js';
import '../portal.css';

export default function FormulasPage() {
  const { token, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('');
  const [systemType, setSystemType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, brands: [], demo_records: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      setData(
        await listFormulas(token, {
          search,
          brand,
          system_type: systemType,
          status,
          page,
          page_size: 20,
        }),
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [token, search, brand, systemType, status, page]);

  const handleDuplicate = async (formula) => {
    setBusy(true);
    setError('');
    try {
      const copy = await duplicateFormula(token, formula.id);
      setNotice(`${copy.name} created as a draft.`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) {
      return;
    }
    setBusy(true);
    try {
      await deleteFormula(token, pendingDelete.id);
      setNotice(`${pendingDelete.name} deleted.`);
      setPendingDelete(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(data.total / 20));

  return (
    <section className="portal-page">
      <div className="portal-page__header">
        <div>
          <p className="portal-page__kicker">Formula Management</p>
          <h2>Create and Manage Formulas</h2>
          <p className="portal-page__copy">
            Automotive shade formulas built from Tinter Master. Published edits create a new version
            instead of overwriting history.
          </p>
        </div>
        {isAdmin ? (
          <PortalButton
            component={Link}
            to="/formulas/new"
            startIcon={<AddOutlinedIcon />}
            className="portal-create-formula"
          >
            Create Formula
          </PortalButton>
        ) : null}
      </div>
      {data.demo_records ? (
        <div className="demo-banner">{data.demo_records} formula versions are demo catalogue data.</div>
      ) : null}
      {error ? <p className="portal-page__error">{error}</p> : null}
      {notice ? <p className="portal-page__notice">{notice}</p> : null}
      <SearchFilters
        aria-label="Search and filter formulas"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(searchInput.trim());
          setPage(1);
        }}
      >
        <SearchField
          aria-label="Search formulas"
          placeholder="Search formula, color, or code"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <select
          aria-label="Filter by car brand"
          value={brand}
          onChange={(event) => {
            setBrand(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All car brands</option>
          {data.brands.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by system type"
          value={systemType}
          onChange={(event) => {
            setSystemType(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All system types</option>
          <option value="1K">1K</option>
          <option value="2K">2K</option>
          <option value="UNCLASSIFIED">Unclassified</option>
        </select>
        <select
          aria-label="Filter by formula status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
        </select>
        <PortalButton type="submit" size="small">
          Search
        </PortalButton>
      </SearchFilters>
      {loading ? <TableSkeleton /> : null}
      {!loading && data.items.length === 0 ? <p className="empty-state">No formulas found.</p> : null}
      <DataTable aria-label="Formula catalogue">
        {!loading && data.items.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Formula Name</th>
                <th>Car Brand</th>
                <th>Color Name</th>
                <th>Color Code</th>
                <th>System Type</th>
                <th>Version</th>
                <th>Base Volume</th>
                <th>Total Weight</th>
                <th>Status</th>
                <th>Last Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((formula) => (
                <tr key={formula.id}>
                  <td>
                    {formula.name}
                    {formula.is_demo ? <div className="muted">Demo</div> : null}
                  </td>
                  <td>{formula.car_brand}</td>
                  <td>{formula.color_name}</td>
                  <td>{formula.color_code}</td>
                  <td>
                    <SystemTypeBadge type={formula.system_type} />
                  </td>
                  <td>v{formula.version}</td>
                  <td>{formatNumber(formula.base_volume, 2)} L</td>
                  <td>{formatNumber(formula.total_weight, 1)} g</td>
                  <td>
                    <StatusBadge status={formula.status} />
                  </td>
                  <td>{formatDate(formula.updated_at)}</td>
                  <td>
                    <div className="portal-icon-actions">
                      <PortalIconButton component={Link} to={`/formulas/${formula.id}`} label="View formula">
                        <VisibilityOutlinedIcon />
                      </PortalIconButton>
                      {isAdmin ? (
                        <PortalIconButton component={Link} to={`/formulas/${formula.id}/edit`} label="Edit formula">
                          <EditOutlinedIcon />
                        </PortalIconButton>
                      ) : null}
                      {isAdmin ? (
                        <PortalIconButton
                          label="Duplicate formula"
                          disabled={busy}
                          onClick={() => handleDuplicate(formula)}
                        >
                          <ContentCopyOutlinedIcon />
                        </PortalIconButton>
                      ) : null}
                      <PortalIconButton
                        component={Link}
                        to={`/formulas/${formula.id}/history`}
                        label="Formula history"
                      >
                        <HistoryOutlinedIcon />
                      </PortalIconButton>
                      {isAdmin ? (
                        <PortalIconButton
                          tone="danger"
                          label="Delete formula"
                          onClick={() => setPendingDelete(formula)}
                        >
                          <DeleteOutlineRoundedIcon />
                        </PortalIconButton>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </DataTable>
      <div className="pagination">
        <PortalButton type="button" tone="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Previous
        </PortalButton>
        <span>
          Page {page} of {pageCount}
        </span>
        <PortalButton
          type="button"
          tone="secondary"
          disabled={page >= pageCount}
          onClick={() => setPage(page + 1)}
        >
          Next
        </PortalButton>
      </div>
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete formula"
        message={`Delete ${pendingDelete?.name} and its version history?`}
        confirmLabel="Delete formula"
        danger
        busy={busy}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleDelete}
      />
    </section>
  );
}

function SystemTypeBadge({ type }) {
  if (type === '1K') {
    return (
      <Chip
        label="1K"
        size="small"
        sx={{
          fontWeight: 700,
          bgcolor: '#edf7f0',
          color: '#168443',
          border: '1px solid #b7dfc3',
        }}
      />
    );
  }
  if (type === '2K') {
    return (
      <Chip
        label="2K"
        size="small"
        sx={{
          fontWeight: 700,
          bgcolor: '#0b3d25',
          color: '#ffffff',
        }}
      />
    );
  }
  return (
    <Chip
      label="Unclassified"
      size="small"
      color="warning"
      variant="outlined"
      sx={{ fontWeight: 600 }}
    />
  );
}
