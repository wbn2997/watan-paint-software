import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';

import { listFormulaVersions } from '../../api/catalog.js';
import { TableSkeleton } from '../../components/PageSkeletons.jsx';
import { DataTable, PortalIconButton, StatusBadge } from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate, formatNumber } from '../../utils/format.js';
import '../portal.css';

export default function FormulaHistoryPage() {
  const { formulaId } = useParams();
  const { token } = useAuth();
  const [versions, setVersions] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listFormulaVersions(token, formulaId)
      .then(setVersions)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [formulaId, token]);

  return (
    <section className="portal-page">
      <Link to={`/formulas/${formulaId}`}>Back to formula</Link>
      <p className="portal-page__kicker">Version history</p>
      <h2>Formula versions</h2>
      {error ? <p className="portal-page__error">{error}</p> : null}
      {loading ? <TableSkeleton /> : null}
      {!loading && versions.length === 0 ? <p className="empty-state">No versions found.</p> : null}
      <DataTable aria-label="Formula version history">
        {versions.length > 0 ? (
          <table>
            <thead>
              <tr>
                <th>Version</th>
                <th>Status</th>
                <th>Date</th>
                <th>Total Weight</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {versions.map((formula) => (
                <tr key={formula.id}>
                  <td>v{formula.version}</td>
                  <td><StatusBadge status={formula.status} /></td>
                  <td>{formula.version_date}</td>
                  <td>{formatNumber(formula.total_weight, 2)} g</td>
                  <td>{formatDate(formula.updated_at)}</td>
                  <td>
                    <PortalIconButton component={Link} to={`/formulas/${formula.id}`} label="Open formula version">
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
