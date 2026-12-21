import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

const STATUS_COLORS = {
  approved: '#168443',
  pending: '#D97706',
  rejected: '#DC2626',
  blocked: '#64736A',
};

export function StatusDonutChart({ items = [] }) {
  const total = items.reduce((sum, item) => sum + (item.count || 0), 0);
  if (total === 0) {
    return <p className="empty-state">No customer records available yet.</p>;
  }

  const radius = 54;
  const stroke = 16;
  const circumference = 2 * Math.PI * radius;
  let accumulated = 0;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', sm: '148px 1fr' },
        gap: 2.5,
        alignItems: 'center',
      }}
    >
      <Box sx={{ position: 'relative', width: 140, height: 140, mx: 'auto' }}>
        <svg viewBox="0 0 140 140" width="140" height="140" aria-label="Customer status distribution">
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#EEF3EF"
            strokeWidth={stroke}
          />
          {items
            .filter((item) => item.count > 0)
            .map((item) => {
              const fraction = item.count / total;
              const dash = fraction * circumference;
              const offset = -accumulated * circumference;
              accumulated += fraction;
              return (
                <circle
                  key={item.status}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={STATUS_COLORS[item.status] || '#168443'}
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={offset}
                  transform="rotate(-90 70 70)"
                >
                  <title>{`${item.label}: ${item.count} (${Math.round(fraction * 100)}%)`}</title>
                </circle>
              );
            })}
        </svg>
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            pointerEvents: 'none',
          }}
        >
          <Typography sx={{ fontSize: '1.35rem', fontWeight: 700, color: '#0B3D25', lineHeight: 1 }}>
            {total}
          </Typography>
          <Typography sx={{ fontSize: '0.72rem', color: '#64736A', mt: 0.25 }}>
            Customers
          </Typography>
        </Box>
      </Box>

      <Stack spacing={1.1}>
        {items.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <Box
              key={item.status}
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    bgcolor: STATUS_COLORS[item.status] || '#168443',
                    flexShrink: 0,
                  }}
                />
                <Typography sx={{ fontSize: '0.84rem', color: '#172B20', fontWeight: 500 }}>
                  {item.label}
                </Typography>
              </Box>
              <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: '#0B3D25' }}>
                {item.count}{' '}
                <Box component="span" sx={{ fontWeight: 500, color: '#64736A', fontSize: '0.76rem' }}>
                  ({pct}%)
                </Box>
              </Typography>
            </Box>
          );
        })}
      </Stack>
    </Box>
  );
}

export function BrandSystemBarChart({ brands = [], systems = [] }) {
  if (!brands.length) {
    return <p className="empty-state">No tinter catalogue records available yet.</p>;
  }
  const maxTotal = Math.max(1, ...brands.map((item) => item.total || 0));

  return (
    <Stack spacing={2}>
      <Stack spacing={1.4}>
        {brands.map((item) => {
          const pct1k = (item.count_1k / maxTotal) * 100;
          const pct2k = (item.count_2k / maxTotal) * 100;
          const other = Math.max(0, item.total - item.count_1k - item.count_2k);
          const pctOther = (other / maxTotal) * 100;
          return (
            <Box key={item.brand}>
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'baseline',
                  mb: 0.5,
                }}
              >
                <Typography sx={{ fontSize: '0.84rem', fontWeight: 700, color: '#172B20' }}>
                  {item.brand}
                </Typography>
                <Typography sx={{ fontSize: '0.78rem', color: '#64736A' }}>
                  <strong style={{ color: '#0B3D25' }}>{item.total}</strong> total · 1K: {item.count_1k} · 2K: {item.count_2k}
                </Typography>
              </Box>
              <Box
                sx={{
                  height: 12,
                  borderRadius: 99,
                  bgcolor: '#EEF3EF',
                  overflow: 'hidden',
                  display: 'flex',
                }}
                title={`${item.brand}: ${item.count_1k} (1K), ${item.count_2k} (2K)`}
              >
                {item.count_1k > 0 ? (
                  <Box sx={{ width: `${pct1k}%`, bgcolor: '#168443', height: '100%' }} />
                ) : null}
                {item.count_2k > 0 ? (
                  <Box sx={{ width: `${pct2k}%`, bgcolor: '#20C957', height: '100%' }} />
                ) : null}
                {other > 0 ? (
                  <Box sx={{ width: `${pctOther}%`, bgcolor: '#94A39B', height: '100%' }} />
                ) : null}
              </Box>
            </Box>
          );
        })}
      </Stack>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2,
          pt: 1,
          borderTop: '1px solid #E2EAE3',
          fontSize: '0.78rem',
          color: '#64736A',
        }}
      >
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: '#168443' }} />
          <span>
            1K System ({systems.find((s) => s.system_type === '1K')?.count ?? 0})
          </span>
        </Box>
        <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: '#20C957' }} />
          <span>
            2K System ({systems.find((s) => s.system_type === '2K')?.count ?? 0})
          </span>
        </Box>
      </Box>
    </Stack>
  );
}

export function SimpleTrendChart({ items = [], series, emptyText = 'No records in the selected date range.' }) {
  if (!items.length) {
    return <p className="empty-state">{emptyText}</p>;
  }

  const max = Math.max(
    1,
    ...items.map((item) => series.reduce((acc, s) => acc + (item[s.key] || 0), 0)),
  );

  return (
    <Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${items.length}, minmax(26px, 1fr))`,
          gap: 1,
          alignItems: 'end',
          height: 164,
          pt: 1.5,
          pb: 0.5,
          borderBottom: '1px solid #E2EAE3',
        }}
      >
        {items.map((item) => {
          const total = series.reduce((acc, s) => acc + (item[s.key] || 0), 0);
          const tooltip = `${item.date}: ${series.map((s) => `${s.label} ${item[s.key] || 0}`).join(', ')}`;
          return (
            <Box
              key={item.date}
              title={tooltip}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-end',
                height: '100%',
                gap: 0.5,
              }}
            >
              <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: '#0B3D25' }}>
                {total}
              </Typography>
              <Box
                sx={{
                  width: '100%',
                  maxWidth: 28,
                  display: 'flex',
                  flexDirection: 'column-reverse',
                  borderRadius: '6px 6px 2px 2px',
                  overflow: 'hidden',
                }}
              >
                {series.map((s) => {
                  const val = item[s.key] || 0;
                  if (val <= 0) return null;
                  const height = Math.max(6, Math.round((val / max) * 112));
                  return (
                    <Box
                      key={s.key}
                      sx={{
                        width: '100%',
                        height,
                        bgcolor: s.color,
                      }}
                    />
                  );
                })}
              </Box>
            </Box>
          );
        })}
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: `repeat(${items.length}, minmax(26px, 1fr))`,
          gap: 1,
          mt: 0.75,
        }}
      >
        {items.map((item) => (
          <Typography
            key={item.date}
            sx={{ fontSize: '0.7rem', color: '#64736A', textAlign: 'center' }}
          >
            {item.date.slice(5)}
          </Typography>
        ))}
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 1.5, fontSize: '0.78rem', color: '#64736A' }}>
        {series.map((s) => (
          <Box key={s.key} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: s.color }} />
            <span>{s.label}</span>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
