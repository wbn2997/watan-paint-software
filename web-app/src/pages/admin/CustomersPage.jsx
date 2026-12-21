import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';

import { listCustomers, listPendingCustomers, listSalesCustomers } from '../../api/customers.js';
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
import '../portal.css';

const FILTERS = ['all', 'pending', 'approved', 'rejected', 'blocked'];
const FILTER_LABELS = {
  all: 'All',
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  blocked: 'Blocked',
};

export default function CustomersPage({ pendingOnly = false, salesView = false }) {
  const { token } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const status = pendingOnly ? 'pending' : searchParams.get('status') || 'all';
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [data, setData] = useState({ items: [], total: 0 });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        let result;
        if (salesView) {
          result = await listSalesCustomers(token, { search });
        } else if (pendingOnly) {
          result = await listPendingCustomers(token, { search });
        } else {
          result = await listCustomers(token, {
            status: status === 'all' ? undefined : status,
            search,
          });
        }
        setData(result);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [token, status, pendingOnly, salesView, search]);

  const detailPath = (id) => (salesView ? `/sales/customers/${id}` : `/admin/customers/${id}`);

  return (
    <section className="portal-page">
      <p className="portal-page__kicker">{salesView ? 'Sales' : 'Admin'}</p>
      <h2>
        {pendingOnly ? 'Pending Registrations' : salesView ? 'Authorized Customers' : 'Manage Customers'}
      </h2>
      <p className="portal-page__copy">
        {salesView
          ? 'Sales can view approved customer accounts. Approvals, rejections, and blocking stay with Admin.'
          : 'Review pending, approved, rejected, and blocked workshop accounts.'}
      </p>
      {!pendingOnly && !salesView ? (
        <div className="filter-row">
          {FILTERS.map((filter) => (
            <button
              key={filter}
              type="button"
              className={status === filter ? 'chip chip--active' : 'chip'}
              onClick={() => setSearchParams(filter === 'all' ? {} : { status: filter })}
            >
              {FILTER_LABELS[filter]}
            </button>
          ))}
        </div>
      ) : null}
      <SearchFilters
        aria-label="Search customers"
        onSubmit={(event) => {
          event.preventDefault();
          setSearch(searchInput.trim());
        }}
      >
        <SearchField
          aria-label="Search customers"
          placeholder="Search name, business, email, or mobile"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
        />
        <PortalButton type="submit" size="small">
          Search
        </PortalButton>
      </SearchFilters>
      {error ? <p className="portal-page__error">{error}</p> : null}
      {loading ? <TableSkeleton /> : null}
      {!loading && data.items.length === 0 ? <p className="empty-state">No customers found.</p> : null}
      <DataTable aria-label="Customer accounts">
        {!loading && data.items.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Business</th>
                <th>Contact</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((customer) => (
                <tr key={customer.id}>
                  <td>
                    <strong>{customer.business_name}</strong>
                    <div>{customer.full_name}</div>
                  </td>
                  <td>
                    <div>{customer.email}</div>
                    <div>{customer.mobile}</div>
                  </td>
                  <td>
                    <StatusBadge status={customer.status} />
                  </td>
                  <td>
                    <PortalIconButton
                      component={Link}
                      to={detailPath(customer.id)}
                      label="View customer"
                    >
                      <VisibilityOutlinedIcon />
                    </PortalIconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </DataTable>
    </section>
  );
}
