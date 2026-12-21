import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';

import { createFormula, getFormula, listTinters, updateFormula } from '../../api/catalog.js';
import { FormulaFormSkeleton } from '../../components/PageSkeletons.jsx';
import { DataTable, PortalIconButton } from '../../components/PortalUI.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatMoney, formatNumber, lineVolume } from '../../utils/format.js';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import '../portal.css';

const createEmptyLine = (systemType = '1K') => ({ tinter_id: '', weight_g: '', system_type: systemType });

export default function FormulaFormPage() {
  const { formulaId } = useParams();
  const isEdit = Boolean(formulaId);
  const { token, user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const navigate = useNavigate();
  const [activeSystemType, setActiveSystemType] = useState('1K');
  const [brandFilter, setBrandFilter] = useState('');
  const [availableBrands, setAvailableBrands] = useState([]);
  const [categoryTinters, setCategoryTinters] = useState([]);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [categoryCounts, setCategoryCounts] = useState({ '1K': null, '2K': null });
  const [knownTinters, setKnownTinters] = useState({});
  const [tinterQuery, setTinterQuery] = useState('');
  const [form, setForm] = useState({
    car_brand: '',
    color_name: '',
    color_code: '',
    color_description: '',
    color_hex: '#3DDC55',
    version_date: new Date().toISOString().slice(0, 10),
    base_volume: '1',
    discount_percent: '0',
    lines: [createEmptyLine('1K')],
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(false);
  const [formulaLoading, setFormulaLoading] = useState(isEdit);
  const [formulaLoadError, setFormulaLoadError] = useState('');

  // Load initial active tinter metadata & category counts dynamically from the API
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      listTinters(token, { page_size: 200, active_only: true, system_type: '1K', sort_by: 'code' }),
      listTinters(token, { page_size: 200, active_only: true, system_type: '2K', sort_by: 'code' }),
    ])
      .then(([res1k, res2k]) => {
        if (cancelled) return;
        setCategoryCounts({ '1K': res1k.total, '2K': res2k.total });
        const brands = Array.from(new Set([...(res1k.brands || []), ...(res2k.brands || [])])).sort();
        setAvailableBrands(brands);
        setKnownTinters((current) => {
          const next = { ...current };
          [...res1k.items, ...res2k.items].forEach((item) => {
            next[item.id] = item;
          });
          return next;
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Fetch tinters for the active system_type + search query dynamically from API
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setCategoryLoading(true);
      listTinters(token, {
        page_size: 200,
        active_only: true,
        system_type: activeSystemType,
        brand: brandFilter || undefined,
        search: tinterQuery.trim() || undefined,
        sort_by: 'code',
      })
        .then((result) => {
          if (cancelled) return;
          setCategoryTinters(result.items);
          setKnownTinters((current) => {
            const next = { ...current };
            result.items.forEach((item) => {
              next[item.id] = item;
            });
            return next;
          });
        })
        .catch((err) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setCategoryLoading(false);
        });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeSystemType, brandFilter, tinterQuery, token]);

  useEffect(() => {
    if (!isEdit) {
      return;
    }
    setFormulaLoading(true);
    setFormulaLoadError('');
    getFormula(token, formulaId)
      .then((formula) => {
        setPublished(formula.status === 'published');
        const detectedType =
          formula.system_type ||
          formula.lines.find((line) => line.system_type === '1K' || line.system_type === '2K')?.system_type;
        if (detectedType) {
          setActiveSystemType(detectedType);
        }
        setKnownTinters((current) => {
          const next = { ...current };
          formula.lines.forEach((line) => {
            if (!next[line.tinter_id]) {
              next[line.tinter_id] = {
                id: line.tinter_id,
                code: line.tinter_code,
                description: line.tinter_name,
                name: line.tinter_name,
                brand: line.brand || 'WATAN',
                system_type: line.system_type || null,
                specific_gravity: line.specific_gravity,
                price: line.price ?? line.selling_rate ?? 0,
                purchase_rate: line.purchase_rate ?? line.price ?? 0,
                selling_rate: line.selling_rate ?? line.price ?? 0,
              };
            }
          });
          return next;
        });
        setForm({
          car_brand: formula.car_brand,
          color_name: formula.color_name,
          color_code: formula.color_code,
          color_description: formula.color_description,
          color_hex: formula.color_hex || '#3DDC55',
          version_date: formula.version_date,
          base_volume: String(formula.base_volume),
          discount_percent: String(formula.costing?.discount_percent ?? 0),
          lines: formula.lines.map((line) => ({
            tinter_id: line.tinter_id,
            weight_g: String(line.weight_g),
            system_type: line.system_type || detectedType || '1K',
          })),
        });
      })
      .catch((err) => {
        setFormulaLoadError(err.message);
        setError(err.message);
      })
      .finally(() => setFormulaLoading(false));
  }, [formulaId, isEdit, token]);

  const tinterMap = knownTinters;

  const selectedSystemTypes = useMemo(() => {
    const types = new Set();
    form.lines.forEach((line) => {
      const tinter = line.tinter_id ? tinterMap[line.tinter_id] : null;
      if (tinter?.system_type === '1K' || tinter?.system_type === '2K') {
        types.add(tinter.system_type);
      }
    });
    return Array.from(types);
  }, [form.lines, tinterMap]);

  const hasSystemConflict = selectedSystemTypes.length > 1;
  const lockedSystemType = selectedSystemTypes.length === 1 ? selectedSystemTypes[0] : null;
  const tabConflictsWithSelections = Boolean(lockedSystemType && lockedSystemType !== activeSystemType);

  const summary = form.lines.reduce(
    (acc, line) => {
      const tinter = tinterMap[line.tinter_id];
      const weight = Number(line.weight_g) || 0;
      if (!tinter || !weight) {
        return acc;
      }
      const volume = lineVolume(weight, tinter.specific_gravity);
      acc.totalWeight += weight;
      acc.totalVolume += volume;
      acc.count += 1;
      acc.purchase += volume * (tinter.purchase_rate || tinter.price || 0);
      acc.selling += volume * (tinter.price || tinter.selling_rate || 0);
      return acc;
    },
    { totalWeight: 0, totalVolume: 0, count: 0, purchase: 0, selling: 0 },
  );
  const parsedDiscount = form.discount_percent === '' ? 0 : Number(form.discount_percent);
  const discountValid =
    Number.isFinite(parsedDiscount) && parsedDiscount >= 0 && parsedDiscount <= 100;
  const discountPercent = discountValid ? parsedDiscount : 0;
  const discountAmount = summary.selling * (discountPercent / 100);
  const finalSelling = summary.selling - discountAmount;
  const profitAfterDiscount = finalSelling - summary.purchase;
  const marginAfterDiscount = finalSelling > 0 ? (profitAfterDiscount / finalSelling) * 100 : 0;

  const updateLine = (index, field, value) => {
    if (field === 'tinter_id' && value) {
      const chosen = tinterMap[value];
      const chosenType = chosen?.system_type;
      const otherTypes = new Set(
        form.lines
          .filter((_, lineIndex) => lineIndex !== index)
          .map((line) => (line.tinter_id ? tinterMap[line.tinter_id]?.system_type : null))
          .filter((type) => type === '1K' || type === '2K'),
      );
      if (chosenType && otherTypes.size > 0 && !otherTypes.has(chosenType)) {
        const existingType = Array.from(otherTypes)[0];
        setError(
          `Incompatible paint systems: cannot add ${chosenType} tinter while ${existingType} tinters are selected. Remove existing ${existingType} rows first.`,
        );
        return;
      }
      setError('');
    }
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) => {
        if (lineIndex !== index) return line;
        if (field === 'tinter_id') {
          const chosen = value ? tinterMap[value] : null;
          return {
            ...line,
            tinter_id: value,
            system_type: chosen?.system_type || activeSystemType,
          };
        }
        return { ...line, [field]: value };
      }),
    }));
  };

  const handleSystemTabChange = (_, nextType) => {
    setActiveSystemType(nextType);
    setTinterQuery('');
    setForm((current) => ({
      ...current,
      lines: current.lines.map((line) =>
        line.tinter_id ? line : { ...line, system_type: nextType },
      ),
    }));
  };

  const clearConflictingRows = (typeToRemove) => {
    setError('');
    setForm((current) => {
      const remaining = current.lines.filter((line) => {
        const tinter = line.tinter_id ? tinterMap[line.tinter_id] : null;
        return tinter?.system_type !== typeToRemove;
      });
      return {
        ...current,
        lines: remaining.length ? remaining : [createEmptyLine(activeSystemType)],
      };
    });
  };

  const save = async (status) => {
    setError('');
    if (!form.car_brand.trim() || !form.color_name.trim() || !form.color_code.trim()) {
      setError('Car brand, color name, and color code are required.');
      return;
    }
    const lines = form.lines
      .filter((line) => line.tinter_id && Number(line.weight_g) > 0)
      .map((line) => ({ tinter_id: line.tinter_id, weight_g: Number(line.weight_g) }));
    if (!lines.length) {
      setError('Add at least one catalogue tinter with a weight in grams.');
      return;
    }
    const systemTypes = new Set(
      lines
        .map((line) => tinterMap[line.tinter_id]?.system_type)
        .filter((type) => type === '1K' || type === '2K'),
    );
    if (systemTypes.size > 1) {
      setError('Incompatible paint systems: 1K and 2K tinters cannot be mixed in the same formula.');
      return;
    }
    if (!discountValid) {
      setError('Discount (%) must be between 0 and 100.');
      return;
    }
    setSaving(true);
    try {
      const resolvedSystemType =
        systemTypes.size === 1 ? Array.from(systemTypes)[0] : null;
      const payload = {
        car_brand: form.car_brand.trim(),
        color_name: form.color_name.trim(),
        color_code: form.color_code.trim(),
        system_type: resolvedSystemType,
        color_description: form.color_description.trim(),
        color_hex: form.color_hex.trim() || '#3DDC55',
        version_date: form.version_date,
        base_volume: Number(form.base_volume),
        discount_percent: Number(discountPercent.toFixed(2)),
        status,
        lines,
      };
      const saved = isEdit
        ? await updateFormula(token, formulaId, payload)
        : await createFormula(token, payload);
      navigate(`/formulas/${saved.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (formulaLoading) {
    return <FormulaFormSkeleton />;
  }

  if (formulaLoadError) {
    return (
      <section className="portal-page">
        <Link to="/formulas">Back to formulas</Link>
        <p className="portal-page__error">{formulaLoadError}</p>
      </section>
    );
  }

  return (
    <section className="portal-page">
      <Link to="/formulas">Back to formulas</Link>
      <p className="portal-page__kicker">Formula Management</p>
      <h2>{isEdit ? 'Edit formula' : 'Create formula'}</h2>
      {published ? (
        <div className="demo-banner">
          This formula is published. Saving creates a new version and keeps the previous version in
          history.
        </div>
      ) : null}
      {error ? <p className="portal-page__error">{error}</p> : null}

      <section className="formula-section">
        <h3>A. Formula Information</h3>
        <div className="formula-grid">
          <label>
            Car Brand
            <input
              value={form.car_brand}
              onChange={(event) => setForm((current) => ({ ...current, car_brand: event.target.value }))}
            />
          </label>
          <label>
            Color Name
            <input
              value={form.color_name}
              onChange={(event) => setForm((current) => ({ ...current, color_name: event.target.value }))}
            />
          </label>
          <label>
            Color Code
            <input
              value={form.color_code}
              onChange={(event) => setForm((current) => ({ ...current, color_code: event.target.value }))}
            />
          </label>
          <label>
            Formula Version
            <input value={isEdit ? 'Assigned on save' : '1'} readOnly />
          </label>
          <label>
            Version Date
            <input
              type="date"
              value={form.version_date}
              onChange={(event) => setForm((current) => ({ ...current, version_date: event.target.value }))}
            />
          </label>
          <label>
            Base Volume (L)
            <input
              type="number"
              min="0.001"
              step="0.001"
              value={form.base_volume}
              onChange={(event) => setForm((current) => ({ ...current, base_volume: event.target.value }))}
            />
          </label>
          <label>
            Color Swatch
            <input
              type="color"
              value={form.color_hex}
              onChange={(event) => setForm((current) => ({ ...current, color_hex: event.target.value }))}
            />
          </label>
        </div>
        <label>
          Color Description
          <textarea
            value={form.color_description}
            onChange={(event) =>
              setForm((current) => ({ ...current, color_description: event.target.value }))
            }
          />
        </label>
      </section>

      <section className="formula-section">
        <h3>B. Tinter Selection</h3>
        <p className="portal-page__copy">
          Select a paint system (1K or 2K), then search and select tinters from Tinter Master. 1K and 2K tinters cannot be mixed in the same formula.
        </p>

        <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
          <Tabs
            value={activeSystemType}
            onChange={handleSystemTabChange}
            aria-label="Paint system type tabs"
            sx={{
              '& .MuiTab-root': { fontWeight: 700, textTransform: 'none', minHeight: 42 },
              '& .Mui-selected': { color: '#14532d !important' },
              '& .MuiTabs-indicator': { backgroundColor: '#16a34a', height: 3 },
            }}
          >
            <Tab
              value="1K"
              label={
                categoryCounts['1K'] !== null
                  ? `1K System (${categoryCounts['1K']})`
                  : '1K System'
              }
            />
            <Tab
              value="2K"
              label={
                categoryCounts['2K'] !== null
                  ? `2K System (${categoryCounts['2K']})`
                  : '2K System'
              }
            />
          </Tabs>
        </Box>

        {hasSystemConflict ? (
          <Alert severity="error">
            Category conflict: this formula contains both 1K and 2K tinters. Remove incompatible rows so all ingredients belong to one paint system before saving.
          </Alert>
        ) : null}

        {!hasSystemConflict && tabConflictsWithSelections ? (
          <Alert
            severity="warning"
            action={
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Button
                  size="small"
                  color="inherit"
                  onClick={() => setActiveSystemType(lockedSystemType)}
                >
                  Back to {lockedSystemType}
                </Button>
                <Button
                  size="small"
                  color="warning"
                  variant="outlined"
                  onClick={() => clearConflictingRows(lockedSystemType)}
                >
                  Clear {lockedSystemType} rows
                </Button>
              </Box>
            }
          >
            You already have {lockedSystemType} tinter(s) selected. Selections are preserved, but 1K and 2K tinters cannot be mixed in the same formula.
          </Alert>
        ) : null}

        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            className="search-field"
            style={{ flex: '1 1 260px' }}
            placeholder={`Search ${activeSystemType} tinters by code, description, or brand`}
            value={tinterQuery}
            onChange={(event) => setTinterQuery(event.target.value)}
          />
          <select
            aria-label="Filter tinters by brand"
            value={brandFilter}
            onChange={(event) => setBrandFilter(event.target.value)}
            style={{ minWidth: 160 }}
          >
            <option value="">All brands</option>
            {(availableBrands.length ? availableBrands : ['NCR', 'NUMIX', 'WATAN']).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </Box>
        {categoryLoading ? (
          <Skeleton variant="rounded" height={44} sx={{ my: 1 }} />
        ) : categoryTinters.length === 0 ? (
          <p className="muted">
            {tinterQuery.trim() || brandFilter
              ? `No active ${activeSystemType} tinters match the current filter.`
              : `No active ${activeSystemType} tinters found in Tinter Master.`}
          </p>
        ) : null}

        <DataTable aria-label="Formula tinter ingredients">
          <table>
            <thead>
              <tr>
                <th>Tinter</th>
                <th>Brand / Type</th>
                <th>S.G.</th>
                <th>Weight (g)</th>
                <th>Volume (L)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {form.lines.map((line, index) => {
                const selected = tinterMap[line.tinter_id];
                const volume = selected ? lineVolume(line.weight_g, selected.specific_gravity) : 0;
                const rowType = selected?.system_type || line.system_type || activeSystemType;
                const rowConflictsWithTab = Boolean(selected?.system_type && selected.system_type !== activeSystemType);
                const selectedInCategory = selected && categoryTinters.some((t) => t.id === selected.id);
                const options = selected && !selectedInCategory ? [selected, ...categoryTinters] : categoryTinters;

                return (
                  <tr
                    key={`${line.tinter_id}-${index}`}
                    style={rowConflictsWithTab ? { backgroundColor: '#fffbeb' } : undefined}
                  >
                    <td>
                      <select
                        value={line.tinter_id}
                        onChange={(event) => updateLine(index, 'tinter_id', event.target.value)}
                      >
                        <option value="">Select {activeSystemType} tinter</option>
                        {options.map((tinter) => {
                          const isOtherType =
                            Boolean(tinter.system_type) && tinter.system_type !== activeSystemType;
                          return (
                            <option
                              key={tinter.id}
                              value={tinter.id}
                              disabled={
                                !isOtherType &&
                                Boolean(lockedSystemType) &&
                                tinter.system_type !== lockedSystemType &&
                                line.tinter_id !== tinter.id
                              }
                            >
                              {tinter.code} · {tinter.description || tinter.name}
                              {tinter.brand ? ` · ${tinter.brand}` : ''}
                              {tinter.system_type ? ` (${tinter.system_type})` : ''}
                            </option>
                          );
                        })}
                      </select>
                    </td>
                    <td>
                      <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'center', flexWrap: 'wrap' }}>
                        {selected?.brand ? (
                          <Chip
                            label={selected.brand}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              bgcolor:
                                selected.brand === 'NUMIX'
                                  ? '#eef6ff'
                                  : selected.brand === 'NCR'
                                    ? '#f3effe'
                                    : '#f1f5f2',
                              color:
                                selected.brand === 'NUMIX'
                                  ? '#1d4ed8'
                                  : selected.brand === 'NCR'
                                    ? '#6d28d9'
                                    : '#374151',
                              border: '1px solid rgba(0, 0, 0, 0.08)',
                            }}
                          />
                        ) : null}
                        <Chip
                          label={selected ? (selected.system_type || 'Unclassified') : rowType}
                          size="small"
                          color={rowConflictsWithTab ? 'warning' : 'default'}
                          variant={selected ? 'filled' : 'outlined'}
                          sx={
                            !rowConflictsWithTab
                              ? {
                                  height: 22,
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  bgcolor: selected
                                    ? rowType === '2K'
                                      ? '#0b3d25'
                                      : '#edf7f0'
                                    : 'transparent',
                                  color: selected
                                    ? rowType === '2K'
                                      ? '#ffffff'
                                      : '#168443'
                                    : rowType === '2K'
                                      ? '#0b3d25'
                                      : '#168443',
                                  border:
                                    selected && rowType === '2K' ? 'none' : '1px solid #b7dfc3',
                                }
                              : { height: 22, fontSize: '0.7rem', fontWeight: 700 }
                          }
                        />
                      </Box>
                    </td>
                    <td>{selected ? formatNumber(selected.specific_gravity, 3) : '—'}</td>
                    <td>
                      <input
                        type="number"
                        min="0.001"
                        step="0.001"
                        value={line.weight_g}
                        onChange={(event) => updateLine(index, 'weight_g', event.target.value)}
                      />
                    </td>
                    <td>{selected ? formatNumber(volume, 4) : '—'}</td>
                    <td>
                      <div className="portal-icon-actions">
                        <PortalIconButton
                          type="button"
                          tone="danger"
                          label={`Remove ingredient row ${index + 1}`}
                          onClick={() =>
                            setForm((current) => ({
                              ...current,
                              lines: current.lines.filter((_, lineIndex) => lineIndex !== index),
                            }))
                          }
                        >
                          <DeleteOutlineRoundedIcon />
                        </PortalIconButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DataTable>
        <button
          type="button"
          className="btn-secondary"
          disabled={tabConflictsWithSelections}
          onClick={() =>
            setForm((current) => ({
              ...current,
              lines: [...current.lines, createEmptyLine(activeSystemType)],
            }))
          }
        >
          Add {activeSystemType} tinter row
        </button>
      </section>

      <section className="formula-section">
        <h3>C. Formula Summary</h3>
        <dl className="detail-grid">
          <div>
            <dt>System Type</dt>
            <dd>{lockedSystemType || 'Unclassified'}</dd>
          </div>
          <div>
            <dt>Total Weight</dt>
            <dd>{formatNumber(summary.totalWeight, 2)} g</dd>
          </div>
          <div>
            <dt>Total Volume</dt>
            <dd>{formatNumber(summary.totalVolume, 4)} L</dd>
          </div>
          <div>
            <dt>Number of Tinters</dt>
            <dd>{summary.count}</dd>
          </div>
          <div>
            <dt>Base Volume</dt>
            <dd>{formatNumber(form.base_volume, 2)} L</dd>
          </div>
        </dl>
        <p className="muted">Volume (L) = Weight (g) / (Specific Gravity × 1000)</p>
      </section>

      {isAdmin ? (
        <section className="formula-section">
          <h3>D. Costing</h3>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
              gap: 1.5,
              mb: 1.5,
            }}
          >
            <Box
              sx={{
                p: 1.75,
                borderRadius: '10px',
                border: '1px solid #E2EAE3',
                bgcolor: '#FAFDFB',
              }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64736A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Original Selling Price
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#172B20', marginTop: 4 }}>
                {formatMoney(summary.selling)}
              </div>
            </Box>

            <Box
              sx={{
                p: 1.75,
                borderRadius: '10px',
                border: discountValid ? '1px solid #C6DEC9' : '1px solid #D92D20',
                bgcolor: '#FFFFFF',
              }}
            >
              <label
                htmlFor="formula-discount-percent"
                style={{
                  display: 'block',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: '#0B3D25',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                  marginBottom: 6,
                }}
              >
                Discount (%)
              </label>
              <input
                id="formula-discount-percent"
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={form.discount_percent}
                onChange={(event) =>
                  setForm((current) => ({ ...current, discount_percent: event.target.value }))
                }
                style={{
                  width: '100%',
                  height: 36,
                  padding: '0 10px',
                  borderRadius: 8,
                  border: '1px solid #C6DEC9',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                  color: '#0B3D25',
                }}
              />
              {!discountValid ? (
                <div style={{ fontSize: '0.72rem', color: '#D92D20', marginTop: 4 }}>
                  Enter a value between 0 and 100.
                </div>
              ) : null}
            </Box>

            <Box
              sx={{
                p: 1.75,
                borderRadius: '10px',
                border: '1px solid #E2EAE3',
                bgcolor: '#FAFDFB',
              }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#64736A', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Discount Amount
              </div>
              <div
                style={{
                  fontSize: '1.15rem',
                  fontWeight: 700,
                  color: discountAmount > 0 ? '#B42318' : '#64736A',
                  marginTop: 4,
                }}
              >
                {discountAmount > 0 ? `− ${formatMoney(discountAmount)}` : formatMoney(0)}
              </div>
            </Box>

            <Box
              sx={{
                p: 1.75,
                borderRadius: '10px',
                border: '1.5px solid #168443',
                bgcolor: '#EDF7F0',
              }}
            >
              <div style={{ fontSize: '0.72rem', fontWeight: 700, color: '#168443', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Final Selling Price
              </div>
              <div style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0B3D25', marginTop: 4 }}>
                {formatMoney(finalSelling)}
              </div>
            </Box>
          </Box>

          <dl className="detail-grid">
            <div>
              <dt>Purchase Cost</dt>
              <dd>{formatMoney(summary.purchase)}</dd>
            </div>
            <div>
              <dt>Profit After Discount</dt>
              <dd style={{ color: profitAfterDiscount < 0 ? '#B42318' : '#0B3D25' }}>
                {formatMoney(profitAfterDiscount)}
              </dd>
            </div>
            <div>
              <dt>Profit Margin</dt>
              <dd style={{ color: marginAfterDiscount < 0 ? '#B42318' : '#168443' }}>
                {formatNumber(marginAfterDiscount, 2)}%
              </dd>
            </div>
          </dl>
        </section>
      ) : (
        <section className="formula-section">
          <h3>D. Costing</h3>
          <p className="portal-page__copy">
            Purchase cost and profit are restricted to authorized Admin users.
          </p>
        </section>
      )}

      <section className="formula-section">
        <h3>E. Save Formula</h3>
        <div className="action-row">
          <button type="button" className="btn-secondary" disabled={saving} onClick={() => save('draft')}>
            Save as Draft
          </button>
          <button type="button" className="btn" disabled={saving} onClick={() => save('published')}>
            Publish Formula
          </button>
        </div>
      </section>
    </section>
  );
}
