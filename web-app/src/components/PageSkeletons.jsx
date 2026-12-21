import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Box from '@mui/material/Box';

export function TableSkeleton({ rows = 6 }) {
  return (
    <Stack spacing={1.25} role="status" aria-label="Loading table">
      <Skeleton variant="rounded" height={44} />
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} variant="rounded" height={52} />
      ))}
    </Stack>
  );
}

export function DashboardSkeleton({ isSales = false }) {
  const kpiCount = isSales ? 4 : 8;
  return (
    <Stack spacing={2.5} role="status" aria-label="Loading dashboard">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 2,
        }}
      >
        {Array.from({ length: kpiCount }).map((_, index) => (
          <Skeleton key={index} variant="rounded" height={132} />
        ))}
      </Box>

      {/* Chart Row 1 */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
          gap: 2.5,
        }}
      >
        <Skeleton variant="rounded" height={240} />
        <Skeleton variant="rounded" height={240} />
      </Box>

      {!isSales ? (
        <>
          {/* Chart Row 2: Formula Creation & Usage Side by Side */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
              gap: 2.5,
            }}
          >
            <Skeleton variant="rounded" height={250} />
            <Skeleton variant="rounded" height={250} />
          </Box>

          {/* Row 3: Recent Activity */}
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', lg: '1.3fr 1fr' },
              gap: 2.5,
            }}
          >
            <Skeleton variant="rounded" height={340} />
            <Stack spacing={2.5}>
              <Skeleton variant="rounded" height={190} />
              <Skeleton variant="rounded" height={130} />
            </Stack>
          </Box>
        </>
      ) : (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: 'repeat(2, 1fr)' },
            gap: 2.5,
          }}
        >
          <Skeleton variant="rounded" height={220} />
          <Skeleton variant="rounded" height={220} />
        </Box>
      )}
    </Stack>
  );
}

export function AnalyticsSkeleton() {
  return (
    <Stack spacing={2} role="status" aria-label="Loading analytics">
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 2,
        }}
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} variant="rounded" height={132} />
        ))}
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' },
          gap: 2,
        }}
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} variant="rounded" height={200} />
        ))}
      </Box>
    </Stack>
  );
}

export function FormulaFormSkeleton() {
  return (
    <Stack spacing={2} role="status" aria-label="Loading formula editor">
      <Skeleton variant="text" width={160} height={24} />
      <Skeleton variant="text" width={260} height={40} />
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' },
          gap: 1.5,
        }}
      >
        {Array.from({ length: 7 }).map((_, index) => (
          <Skeleton key={index} variant="rounded" height={48} />
        ))}
      </Box>
      <Skeleton variant="rounded" height={280} />
      <Skeleton variant="rounded" height={150} />
    </Stack>
  );
}

export function PortalLoadingSkeleton() {
  return (
    <Box
      aria-label="Loading portal"
      role="status"
      sx={{
        minHeight: '100vh',
        bgcolor: '#F5F8F5',
        p: { xs: 2, md: 4 },
      }}
    >
      <Stack spacing={2.5} sx={{ maxWidth: 1200, mx: 'auto' }}>
        <Skeleton variant="rounded" height={52} />
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
            gap: 2,
          }}
        >
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} variant="rounded" height={124} />
          ))}
        </Box>
        <Skeleton variant="rounded" height={260} />
      </Stack>
    </Box>
  );
}

export function DetailSkeleton() {
  return (
    <Stack spacing={1.5} role="status" aria-label="Loading details">
      <Skeleton variant="text" width={180} height={28} />
      <Skeleton variant="text" width={280} height={40} />
      <Skeleton variant="rounded" height={180} />
      <Skeleton variant="rounded" height={240} />
    </Stack>
  );
}
