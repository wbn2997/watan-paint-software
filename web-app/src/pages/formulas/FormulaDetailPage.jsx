import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Chip from '@mui/material/Chip';

import { downloadFormulaPdf, duplicateFormula, getFormula } from '../../api/catalog.js';
import { canMutate, canViewCosting } from '../../auth/permissions.js';
import { DetailSkeleton } from '../../components/PageSkeletons.jsx';
import { DataTable, StatusBadge } from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate, formatMoney, formatNumber } from '../../utils/format.js';
import '../portal.css';

export default function FormulaDetailPage() {
  const { formulaId } = useParams();
  const { token, user } = useAuth();
  const isAdmin = canMutate(user?.role);
  const showCosting = canViewCosting(user?.role);
  const navigate = useNavigate();
  const [formula, setFormula] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    getFormula(token, formulaId)
      .then(setFormula)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [formulaId, token]);

  const handleDuplicate = async () => {
    setBusy(true);
    try {
      const copy = await duplicateFormula(token, formula.id);
      navigate(`/formulas/${copy.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <DetailSkeleton />;
  }

  return (
    <section className="portal-page">
      <Link to="/formulas">Back to formulas</Link>
      <p className="portal-page__kicker">Formula details</p>
      <h2>{formula?.name || 'Formula'}</h2>
      {formula?.is_demo ? <div className="demo-banner">This formula is demo catalogue data.</div> : null}
      {error ? <p className="portal-page__error">{error}</p> : null}
      {formula ? (
        <>
          <dl className="detail-grid">
            <div>
              <dt>Vehicle Brand</dt>
              <dd>{formula.car_brand}</dd>
            </div>
            <div>
              <dt>Color Name</dt>
              <dd>{formula.color_name}</dd>
            </div>
            <div>
              <dt>Color Code</dt>
              <dd>{formula.color_code}</dd>
            </div>
            <div>
              <dt>System Type</dt>
              <dd>
                {formula.system_type === '1K' ? (
                  <Chip
                    label="1K"
                    size="small"
                    sx={{ fontWeight: 700, bgcolor: '#edf7f0', color: '#168443', border: '1px solid #b7dfc3' }}
                  />
                ) : formula.system_type === '2K' ? (
                  <Chip
                    label="2K"
                    size="small"
                    sx={{ fontWeight: 700, bgcolor: '#0b3d25', color: '#ffffff' }}
                  />
                ) : (
                  <Chip label="Unclassified" size="small" color="warning" variant="outlined" sx={{ fontWeight: 600 }} />
                )}
              </dd>
            </div>
            <div>
              <dt>Color Swatch</dt>
              <dd>
                <span
                  aria-label={formula.color_hex}
                  style={{
                    display: 'inline-block',
                    width: 28,
                    height: 28,
                    borderRadius: 6,
                    background: formula.color_hex || '#3DDC55',
                    border: '1px solid #d5ddd8',
                    verticalAlign: 'middle',
                  }}
                />{' '}
                {formula.color_hex || '—'}
              </dd>
            </div>
            <div>
              <dt>Formula Version</dt>
              <dd>
                v{formula.version} · {formula.version_date}
              </dd>
            </div>
            <div>
              <dt>Status</dt>
              <dd><StatusBadge status={formula.status} /></dd>
            </div>
            <div>
              <dt>Total Weight</dt>
              <dd>{formatNumber(formula.total_weight, 2)} g</dd>
            </div>
            <div>
              <dt>Total Volume</dt>
              <dd>{formatNumber(formula.total_volume, 4)} L</dd>
            </div>
            <div>
              <dt>Updated</dt>
              <dd>{formatDate(formula.updated_at)}</dd>
            </div>
          </dl>
          <div className="action-row">
            {isAdmin ? (
              <Link className="btn" to={`/formulas/${formula.id}/edit`}>
                Edit Formula
              </Link>
            ) : null}
            {isAdmin ? (
              <button type="button" className="btn-secondary" disabled={busy} onClick={handleDuplicate}>
                Duplicate
              </button>
            ) : null}
            <button
              type="button"
              className="btn-secondary"
              onClick={() =>
                downloadFormulaPdf(token, formula.id, `${formula.color_code}-v${formula.version}.pdf`)
              }
            >
              Download PDF
            </button>
            <Link className="btn-secondary" to={`/formulas/${formula.id}/history`}>
              View Version History
            </Link>
          </div>
          <DataTable aria-label="Formula ingredients">
            <table>
              <thead>
                <tr>
                  <th>Tinter</th>
                  <th>Brand / Type</th>
                  <th>Weight (g)</th>
                  <th>Volume (L)</th>
                  <th>S.G.</th>
                </tr>
              </thead>
              <tbody>
                {formula.lines.map((line) => (
                  <tr key={line.tinter_id}>
                    <td>
                      {line.tinter_code} · {line.tinter_name}
                    </td>
                    <td>
                      <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        {line.brand ? (
                          <Chip
                            label={line.brand}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              bgcolor:
                                line.brand === 'NUMIX'
                                  ? '#eef6ff'
                                  : line.brand === 'NCR'
                                    ? '#f3effe'
                                    : '#f1f5f2',
                              color:
                                line.brand === 'NUMIX'
                                  ? '#1d4ed8'
                                  : line.brand === 'NCR'
                                    ? '#6d28d9'
                                    : '#374151',
                              border: '1px solid rgba(0, 0, 0, 0.08)',
                            }}
                          />
                        ) : null}
                        {line.system_type === '1K' ? (
                          <Chip
                            label="1K"
                            size="small"
                            sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700, bgcolor: '#edf7f0', color: '#168443', border: '1px solid #b7dfc3' }}
                          />
                        ) : line.system_type === '2K' ? (
                          <Chip
                            label="2K"
                            size="small"
                            sx={{ height: 22, fontSize: '0.7rem', fontWeight: 700, bgcolor: '#0b3d25', color: '#ffffff' }}
                          />
                        ) : (
                          <Chip label="Unclassified" size="small" color="warning" variant="outlined" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600 }} />
                        )}
                      </span>
                    </td>
                    <td>{formatNumber(line.weight_g, 2)}</td>
                    <td>{formatNumber(line.volume_l, 4)}</td>
                    <td>{formatNumber(line.specific_gravity, 3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DataTable>
          {showCosting && formula.costing ? (
            <section className="formula-section">
              <h3>Cost Summary</h3>
              {isAdmin && formula.costing.discount_percent !== null && formula.costing.discount_percent !== undefined ? (
                <dl className="detail-grid">
                  <div>
                    <dt>Original Selling Price</dt>
                    <dd>{formatMoney(formula.costing.selling_price)}</dd>
                  </div>
                  <div>
                    <dt>Discount (%)</dt>
                    <dd>{formatNumber(formula.costing.discount_percent, 2)}%</dd>
                  </div>
                  <div>
                    <dt>Discount Amount</dt>
                    <dd style={{ color: formula.costing.discount_amount > 0 ? '#B42318' : '#64736A' }}>
                      {formula.costing.discount_amount > 0
                        ? `− ${formatMoney(formula.costing.discount_amount)}`
                        : formatMoney(0)}
                    </dd>
                  </div>
                  <div>
                    <dt>Final Selling Price</dt>
                    <dd style={{ color: '#0B3D25', fontWeight: 800 }}>
                      {formatMoney(formula.costing.final_selling_price)}
                    </dd>
                  </div>
                  <div>
                    <dt>Purchase Cost</dt>
                    <dd>{formatMoney(formula.costing.purchase_cost)}</dd>
                  </div>
                  <div>
                    <dt>Profit After Discount</dt>
                    <dd>{formatMoney(formula.costing.profit_after_discount)}</dd>
                  </div>
                  <div>
                    <dt>Profit Margin</dt>
                    <dd>{formatNumber(formula.costing.profit_margin_after_discount, 2)}%</dd>
                  </div>
                </dl>
              ) : (
                <dl className="detail-grid">
                  <div>
                    <dt>Purchase Cost</dt>
                    <dd>{formatMoney(formula.costing.purchase_cost)}</dd>
                  </div>
                  <div>
                    <dt>Selling Price</dt>
                    <dd>{formatMoney(formula.costing.selling_price)}</dd>
                  </div>
                  <div>
                    <dt>Profit</dt>
                    <dd>{formatMoney(formula.costing.profit)}</dd>
                  </div>
                  <div>
                    <dt>Profit Margin</dt>
                    <dd>{formatNumber(formula.costing.profit_margin, 2)}%</dd>
                  </div>
                </dl>
              )}
            </section>
          ) : (
            <p className="portal-page__copy">Cost summary is available to authorized users only.</p>
          )}
        </>
      ) : null}
    </section>
  );
}
