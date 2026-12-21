import StatusCard from '../components/StatusCard.jsx';
import { useAppInfo } from '../hooks/useAppInfo.js';
import './HomePage.css';

export default function HomePage() {
  const appInfo = useAppInfo();

  return (
    <section className="home-page">
      <p className="home-page__kicker">Web application foundation</p>
      <h2>WATAN platform workspace</h2>
      <p className="home-page__copy">
        This React application is ready for upcoming admin and customer web
        features. Business workflows are not implemented in this phase.
      </p>
      <StatusCard title="Application status" value={appInfo.status} />
    </section>
  );
}
