import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';

const BUTTON_TONES = {
  primary: { variant: 'contained', color: 'primary' },
  secondary: { variant: 'outlined', color: 'primary' },
  danger: { variant: 'outlined', color: 'error' },
  dangerPrimary: { variant: 'contained', color: 'error' },
  ghost: { variant: 'text', color: 'inherit' },
};

const STATUS_VARIANTS = new Set([
  'active',
  'approved',
  'blocked',
  'draft',
  'inactive',
  'pending',
  'published',
  'rejected',
]);

export function PortalButton({ tone = 'primary', variant, color, ...props }) {
  const defaults = BUTTON_TONES[tone] || BUTTON_TONES.primary;
  return (
    <Button
      disableElevation
      {...props}
      variant={variant || defaults.variant}
      color={color || defaults.color}
    />
  );
}

export function PortalIconButton({ label, tone = 'neutral', children, className = '', ...props }) {
  return (
    <Tooltip title={label}>
      <IconButton
        {...props}
        aria-label={label}
        size="small"
        className={`portal-icon-button portal-icon-button--${tone} ${className}`.trim()}
      >
        {children}
      </IconButton>
    </Tooltip>
  );
}

export function StatusBadge({ status, label }) {
  const value = String(status || 'unknown').toLowerCase();
  const variant = STATUS_VARIANTS.has(value) ? value : 'default';
  const text = label || value.replace(/_/g, ' ');

  return (
    <span className={`status-badge status-badge--${variant}`} aria-label={`Status: ${text}`}>
      {text}
    </span>
  );
}

export function SearchField({ InputProps, size = 'small', ...props }) {
  return (
    <TextField
      {...props}
      size={size}
      InputProps={{
        ...InputProps,
        startAdornment: (
          <>
            <InputAdornment position="start">
              <SearchRoundedIcon fontSize="small" />
            </InputAdornment>
            {InputProps?.startAdornment}
          </>
        ),
      }}
    />
  );
}

export function SearchFilters({ children, className = '', ...props }) {
  return (
    <form className={`portal-search-filters ${className}`.trim()} {...props}>
      {children}
    </form>
  );
}

export function DataTable({ children, className = '', role = 'region', tabIndex = 0, ...props }) {
  return (
    <div
      className={`portal-data-table ${className}`.trim()}
      role={role}
      tabIndex={tabIndex}
      {...props}
    >
      {children}
    </div>
  );
}

export function BrandBadge({ brand }) {
  const value = brand || 'WATAN';
  return (
    <Chip
      label={value}
      size="small"
      sx={{
        height: 24,
        fontSize: '0.72rem',
        fontWeight: 700,
        bgcolor:
          value === 'NUMIX' ? '#eef6ff' : value === 'NCR' ? '#f3effe' : '#f1f5f2',
        color:
          value === 'NUMIX' ? '#1d4ed8' : value === 'NCR' ? '#6d28d9' : '#374151',
        border: '1px solid rgba(0, 0, 0, 0.08)',
      }}
    />
  );
}

export function SystemTypeBadge({ type }) {
  if (type === '1K') {
    return (
      <Chip
        label="1K"
        size="small"
        sx={{
          height: 24,
          fontSize: '0.72rem',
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
          height: 24,
          fontSize: '0.72rem',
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
      sx={{ height: 24, fontSize: '0.72rem', fontWeight: 600 }}
    />
  );
}

export function getPortalInitials(name) {
  const initials = String(name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase();

  return initials || 'W';
}
