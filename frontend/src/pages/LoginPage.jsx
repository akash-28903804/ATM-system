import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react';
import { getErrorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Brand from '../components/Brand.jsx';

export default function LoginPage() {
  const { user, ready, signIn } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();

  if (!ready) return <div className="auth-loading"><span className="spinner spinner-dark" /> Checking your secure session…</div>;
  if (user) return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    setError('');
    if (!username.trim() || !password) {
      setError('Enter your username and password to continue.');
      return;
    }

    submitting.current = true;
    setLoading(true);
    try {
      await signIn({ username: username.trim(), password });
      setPassword('');
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  return (
    <main className="login-screen">
      <section className="login-story">
        <div className="login-story-inner">
          <Brand />
          <div className="story-copy">
            <div className="eyebrow"><Sparkles size={14} /> YOUR MONEY, IN MOTION</div>
            <h1><em>Small savings<br /><bdi>big</bdi> changes in future.</em></h1>
            <p>A considered, secure banking experience. Your everyday money, made effortless.</p>
            <div className="story-points">
              <div><span className="point-icon"><ShieldCheck size={18} /></span><span><b>Protected by design</b><small>Your security is always the priority.</small></span></div>
              <div><span className="point-icon"><ArrowRight size={18} /></span><span><b>Two-step access</b><small>Application sign-in, then your ATM card.</small></span></div>
            </div>
          </div>
          <div className="story-bottom">NORTHSTAR FINANCIAL <span>·</span> DEMONSTRATION EXPERIENCE</div>
        </div>
      </section>
      <section className="login-panel">
        <div className="login-form-wrap">
          <div className="login-mobile-brand"><Brand /></div>
          <div className="form-heading">
            <div className="eyebrow">APPLICATION SIGN IN</div>
            <h2>Welcome back.</h2>
            <p>Sign in to your Northstar application account.</p>
          </div>
          {location.state?.notice && <div className="notice-banner" role="status">{location.state.notice}</div>}
          <form onSubmit={submit} noValidate>
            <label className="field-label" htmlFor="username">Username</label>
            <div className="input-wrap">
              <input
                id="username"
                name="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                maxLength={32}
                required
                placeholder="Enter your username"
              />
            </div>
            <div className="pin-row">
              <label className="field-label" htmlFor="password">Password</label>
              <span className="pin-lock"><ShieldCheck size={13} /> SECURE SIGN IN</span>
            </div>
            <div className="input-wrap">
              <input
                id="password"
                name="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                maxLength={128}
                required
                placeholder="Enter your password"
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {error && <div className="error-banner" role="alert">{error}</div>}
            <button type="submit" className="button button-primary login-submit" disabled={loading}>
              {loading ? <><span className="spinner" /> Signing in…</> : <>Sign in securely <ArrowRight size={18} /></>}
            </button>
          </form>
          <div className="auth-switch">Don't have an account? <Link to="/register">Create an account</Link></div>
          <div className="login-security"><ShieldCheck size={15} /> Protected with bank-grade security</div>
        </div>
        <footer className="login-footer">DEMO ONLY · NO REAL BANKING SERVICES <span>© 2026 Northstar</span></footer>
      </section>
    </main>
  );
}
