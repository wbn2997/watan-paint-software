import { createTheme } from '@mui/material/styles';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#168443',
      dark: '#0b3d25',
      light: '#20c957',
      contrastText: '#ffffff',
    },
    error: {
      main: '#c2372d',
      dark: '#9f2820',
      contrastText: '#ffffff',
    },
    background: {
      default: '#f5f8f5',
      paper: '#ffffff',
    },
    text: {
      primary: '#172b20',
      secondary: '#64736a',
    },
    divider: '#e2eae3',
  },
  typography: {
    fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif',
    h4: { fontWeight: 700, color: '#0b3d25', fontSize: '1.65rem', letterSpacing: '-0.02em' },
    h5: { fontWeight: 700, color: '#0b3d25' },
    h6: { fontWeight: 700, color: '#0b3d25', fontSize: '1.05rem' },
  },
  shape: { borderRadius: 10 },
  components: {
    MuiButton: {
      defaultProps: {
        disableElevation: true,
      },
      styleOverrides: {
        root: {
          minHeight: 40,
          borderRadius: 8,
          padding: '8px 16px',
          textTransform: 'none',
          fontWeight: 600,
          fontSize: '0.875rem',
          lineHeight: 1.25,
          boxShadow: 'none',
          whiteSpace: 'nowrap',
          transition: 'background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease',
          '& .MuiButton-startIcon': { marginRight: 6 },
          '& .MuiButton-startIcon > *:nth-of-type(1)': { fontSize: 18 },
        },
        sizeSmall: {
          minHeight: 34,
          padding: '6px 12px',
          fontSize: '0.8125rem',
        },
        containedPrimary: {
          backgroundColor: '#168443',
          color: '#ffffff',
          '&:hover, &:active, &:focus-visible': {
            backgroundColor: '#0b3d25',
            color: '#ffffff',
            boxShadow: 'none',
          },
          '&.Mui-disabled': {
            backgroundColor: '#c8ddd0',
            color: '#ffffff',
          },
        },
        containedError: {
          backgroundColor: '#c2372d',
          color: '#ffffff',
          '&:hover, &:active, &:focus-visible': {
            backgroundColor: '#9f2820',
            color: '#ffffff',
            boxShadow: 'none',
          },
          '&.Mui-disabled': {
            backgroundColor: '#e8b9b5',
            color: '#ffffff',
          },
        },
        outlinedPrimary: {
          borderColor: '#cbd8ce',
          backgroundColor: '#ffffff',
          color: '#172b20',
          '&:hover, &:focus-visible': {
            borderColor: '#168443',
            backgroundColor: '#edf7f0',
            color: '#0b3d25',
          },
        },
        outlinedError: {
          borderColor: '#f1c4c0',
          backgroundColor: '#ffffff',
          color: '#b42318',
          '&:hover, &:focus-visible': {
            borderColor: '#c2372d',
            backgroundColor: '#fff5f5',
            color: '#9f2820',
          },
        },
        text: {
          color: '#172b20',
          '&:hover': {
            backgroundColor: '#edf4ef',
            color: '#0b3d25',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: { backgroundImage: 'none' },
        outlined: {
          borderColor: '#e2eae3',
          borderRadius: 12,
          boxShadow: '0 1px 2px rgba(11, 61, 37, 0.04)',
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: '#ffffff',
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#168443' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
            borderColor: '#168443',
            borderWidth: 1.5,
          },
        },
        inputSizeSmall: {
          paddingTop: '9px',
          paddingBottom: '9px',
        },
        notchedOutline: { borderColor: '#d4dfd6' },
      },
    },
    MuiSelect: {
      styleOverrides: {
        select: {
          minHeight: '1.25em',
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          padding: '12px 16px',
          borderBottom: '1px solid #e2eae3',
          color: '#172b20',
          fontSize: '0.875rem',
        },
        head: {
          backgroundColor: '#f5f8f5',
          color: '#52635a',
          fontSize: '0.75rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.04em',
          whiteSpace: 'nowrap',
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          '&.MuiTableRow-hover:hover': { backgroundColor: '#f8fbf8' },
        },
      },
    },
    MuiTablePagination: {
      styleOverrides: {
        root: { color: '#64736a', borderTop: '1px solid #e2eae3' },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: { backgroundColor: '#e8f1eb' },
      },
    },
  },
});

export default theme;
