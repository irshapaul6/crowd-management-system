import { useState } from 'react';
import type { FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_MODE } from '../lib/config';

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return <Navigate to="/overview" replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!loginId.trim() || !password) {
      setError('Please enter your login ID and password.');
      return;
    }
    setLoading(true);
    try {
      await login(loginId.trim(), password);
      navigate('/overview');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="login-page login-reference-mode">
      <div className="login-reference-bg" aria-hidden="true" />
      <h1 className="visually-hidden">Welcome to the Crowd Management System</h1>
      <section className="login-card" aria-label="Sign in to Kloudspot Crowd Management System">
        <header className="login-card-header" aria-hidden="true">
          <img className="login-mobile-logo" src="/kloudspot-wordmark.png" alt="Kloudspot" />
        </header>
        <form onSubmit={onSubmit} className="login-form" noValidate>
          <div className="login-field login-id-field">
            <label htmlFor="loginId">Log In *</label>
            <input
              id="loginId"
              value={loginId}
              onChange={(event) => setLoginId(event.target.value)}
              autoComplete="username"
              aria-invalid={!!error && !loginId.trim()}
              required
            />
          </div>
          <div className="login-field login-password-field">
            <label htmlFor="password">Password *</label>
            <div className="login-password-wrap">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                placeholder="*********"
                aria-invalid={!!error && !password}
                required
              />
              <button
                type="button"
                className="password-visibility"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={21} /> : <Eye size={21} />}
              </button>
            </div>
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button className="login-submit" type="submit" disabled={loading} aria-label="Login">
            <span className="desktop-submit-label">{loading ? 'Logging in…' : 'Login'}</span>
            <span className="mobile-submit-label">{loading ? 'Logging in…' : 'Login'}</span>
          </button>
          <p className="login-preview-note">Only the approved staging email accounts can sign in.</p>
        </form>
      </section>
    </main>
  );
}
