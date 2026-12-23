import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import logoLockup from '../assets/logo-lockup.png';
import { resetPasswordRequest, validateResetTokenRequest } from '../api/auth.js';
import { ApiError } from '../api/client.js';
import PasswordField from '../components/PasswordField.jsx';
import './LoginPage.css';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') || '').trim();

  const [checking, setChecking] = useState(true);
  const [tokenValid, setTokenValid] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setChecking(false);
      setTokenValid(false);
      setError('This password reset link is missing a token or is invalid. Please request a new one.');
      return;
    }

    setChecking(true);
    setError('');
    validateResetTokenRequest(token)
      .then((res) => {
        if (cancelled) return;
        if (res?.valid) {
          setTokenValid(true);
        } else {
          setTokenValid(false);
          setError(
            res?.message ||
              'This password reset link is invalid, expired, or has already been used. Please request a new one.',
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setTokenValid(false);
        setError(
          err instanceof ApiError
            ? err.message
            : 'Unable to verify your password reset link. Please check your connection and try again.',
        );
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (newPassword.length > 72) {
      setError('Password must be 72 characters or fewer.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await resetPasswordRequest({
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setSuccessMessage(
        response?.message ||
          'Your password has been reset successfully. You can now sign in with your new password.',
      );
      setTokenValid(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to reset password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={handleSubmit} noValidate>
        <div className="login-card__logo">
          <img src={logoLockup} alt="WATAN" />
        </div>
        <p className="login-card__kicker">AUTO REFINISH PAINT</p>
        <h1>Reset Password</h1>

        {checking ? (
          <p className="login-card__copy">Verifying your password reset link…</p>
        ) : successMessage ? (
          <>
            <p
              style={{
                margin: 0,
                padding: '12px 14px',
                borderRadius: 10,
                background: '#EDF7F0',
                border: '1px solid #B7DFC3',
                color: '#0B3D25',
                fontSize: '0.92rem',
                lineHeight: 1.5,
              }}
              role="status"
            >
              {successMessage}
            </p>
            <Link
              to="/login"
              className="btn"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
              }}
            >
              Return to Login
            </Link>
          </>
        ) : tokenValid ? (
          <>
            <p className="login-card__copy">
              Enter and confirm your new password below. Minimum 8 characters required.
            </p>
            <label>
              New Password
              <PasswordField
                value={newPassword}
                onChange={(event) => {
                  setNewPassword(event.target.value);
                  if (error) setError('');
                }}
                placeholder="At least 8 characters"
                autoComplete="new-password"
              />
            </label>
            <label>
              Confirm Password
              <PasswordField
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  if (error) setError('');
                }}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
              />
            </label>
            {error ? <p className="login-card__error" role="alert">{error}</p> : null}
            <button className="btn" type="submit" disabled={submitting}>
              {submitting ? 'Updating Password…' : 'Reset Password'}
            </button>
          </>
        ) : (
          <>
            {error ? <p className="login-card__error" role="alert">{error}</p> : null}
            <p className="login-card__copy">
              Open the WATAN mobile app and use <strong>Forgot Password</strong> to request a fresh reset link.
            </p>
            <Link
              to="/login"
              className="btn"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                textDecoration: 'none',
              }}
            >
              Return to Login
            </Link>
          </>
        )}
      </form>
    </div>
  );
}
