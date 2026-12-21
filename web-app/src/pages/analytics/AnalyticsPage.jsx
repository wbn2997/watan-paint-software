import { useEffect, useState } from 'react';

import { getAnalytics } from '../../api/catalog.js';
import { AnalyticsSkeleton } from '../../components/PageSkeletons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDate } from '../../utils/format.js';
import '../portal.css';

export default function AnalyticsPage() {
  const { token } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAnalytics(token)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <section className="portal-page">
      <p className="portal-page__kicker">Track & Sync</p>
      <h2>Analytics</h2>
      <p className="portal-page__copy">
        Live metrics are counted from current portal activity. Demo events from the seeded catalogue
        are listed separately and are not treated as business statistics.
      </p>
      {error ? <p className="portal-page__error">{error}</p> : null}
      {loading ? <AnalyticsSkeleton /> : null}
      {data ? (
        <>
          <div className="stat-grid">
            <article>
              <span>Formula searches</span>
              <strong>{data.formula_searches}</strong>
              <small>Live events</small>
            </article>
            <article>
              <span>Formula downloads</span>
              <strong>{data.formula_downloads}</strong>
              <small>Live events</small>
            </article>
            <article>
              <span>Active customers</span>
              <strong>{data.active_customers}</strong>
            </article>
            <article>
              <span>Demo events</span>
              <strong>{data.demo_events}</strong>
              <small>Sample activity only</small>
            </article>
          </div>
          <div className="split-grid" style={{ marginTop: 16 }}>
            <article className="panel">
              <h3>Most searched shades</h3>
              {data.most_searched_shades.length === 0 ? (
                <p className="empty-state">No live formula searches yet.</p>
              ) : (
                <ul>
                  {data.most_searched_shades.map((item) => (
                    <li key={item.label}>
                      {item.label} · {item.count}
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="panel">
              <h3>Most downloaded formulas</h3>
              {data.most_downloaded_formulas.length === 0 ? (
                <p className="empty-state">No live formula downloads yet.</p>
              ) : (
                <ul>
                  {data.most_downloaded_formulas.map((item) => (
                    <li key={item.label}>
                      {item.label} · {item.count}
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="panel">
              <h3>Recent activity</h3>
              <ul>
                {data.recent_activity.map((event) => (
                  <li key={event.id}>
                    {event.label} · {event.event_type}
                    {event.is_demo ? ' · Demo' : ' · Live'} · {formatDate(event.created_at)}
                  </li>
                ))}
              </ul>
            </article>
            <article className="panel">
              <h3>Synchronization status</h3>
              <p>Backend: {data.sync_status.backend}</p>
              <p>Storage: {data.sync_status.storage}</p>
              <p>Database: {data.sync_status.database}</p>
              <p>Tinters: {data.sync_status.tinters}</p>
              <p>Formulas: {data.sync_status.formulas}</p>
              <p className="portal-page__copy">{data.sync_status.note}</p>
            </article>
          </div>
        </>
      ) : null}
    </section>
  );
}
