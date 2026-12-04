import { organizationApi } from '../../api/organization.api';
import { readingsApi } from '../../api/readings.api';
import { Alert, ErrorState, LoadingBlock } from '../../components/Feedback';
import { PageHeader } from '../../components/PageHeader';
import { useAsync } from '../../lib/hooks';
import { Link } from '../../lib/router';
import { useAuth } from '../auth/AuthContext';

export function DashboardPage() {
  const { user, organization } = useAuth();
  const org = useAsync((s) => organizationApi.get(s), []);
  const review = useAsync((s) => readingsApi.list({ status: 'NEEDS_REVIEW', pageSize: 1 }, s), []);

  if (org.loading && !org.data) return <LoadingBlock />;
  if (org.error && !org.data) return <ErrorState error={org.error} onRetry={org.reload} />;
  const counts = org.data?._count;
  const needsReview = review.data?.total ?? 0;

  const tiles = [
    { label: 'Buildings', value: counts?.buildings, to: '/buildings' },
    { label: 'Departments', value: counts?.departments, to: '/departments' },
    { label: 'Meters', value: counts?.meters, to: '/meters' },
    { label: 'Users', value: counts?.users, to: '/users' },
  ];

  return (
    <>
      <PageHeader title={`Welcome, ${user?.fullName.split(' ')[0] ?? ''}`} description={organization?.name} />
      {needsReview > 0 && (
        <Alert tone="warning">
          {needsReview} {needsReview === 1 ? 'reading needs' : 'readings need'} review. <Link to="/readings?status=NEEDS_REVIEW">Review now</Link>
        </Alert>
      )}
      <div className="tiles">
        {tiles.map((t) => {
          const body = (
            <>
              <span className="tile__value">{t.value ?? '—'}</span>
              <span className="tile__label">{t.label}</span>
            </>
          );
          return t.to ? <Link key={t.label} to={t.to} className="tile">{body}</Link> : <div key={t.label} className="tile">{body}</div>;
        })}
      </div>
    </>
  );
}
