import AppHeader from '../components/AppHeader.jsx';
import './AppLayout.css';

export default function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <AppHeader />
      <main className="app-layout__content">{children}</main>
    </div>
  );
}
