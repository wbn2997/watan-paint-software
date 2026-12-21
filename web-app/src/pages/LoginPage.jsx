import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';

import logoLockup from '../assets/logo-lockup.png';
import { ApiError } from '../api/client.js';
import { getRoleHome } from '../auth/permissions.js';
import PasswordField from '../components/PasswordField.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import './LoginPage.css';

export default function LoginPage() {
  const { user, ready, login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (ready && user) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!identifier.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      const profile = await login(identifier.trim(), password);
      navigate(getRoleHome(profile.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-card__logo">
          <img src={logoLockup} alt="WATAN" />
        </div>
        <p className="login-card__kicker">AUTO REFINISH PAINT</p>
        <h1>Paint Management Portal</h1>
        <p className="login-card__copy">Admin, Accounts, and Sales sign in to access the WATAN portal.</p>
        <label>
          Email
          <input
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            autoComplete="username"
            placeholder="Email / Username"
          />
        </label>
        <label>
          Password
          <PasswordField
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Password"
          />
        </label>
        {error ? <p className="login-card__error">{error}</p> : null}
        <button className="btn" type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Login'}
        </button>
      </form>
    </div>
  );
}
