import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Sparkles } from 'lucide-react';
import { getPasswordRequirements, validateRegistrationInput } from '../../../shared/registrationValidation.mjs';
import { useAuth } from '../context/AuthContext.jsx';
import { getErrorMessage, default as api } from '../services/api.js';
import Brand from '../components/Brand.jsx';

const INITIAL_FORM = {
  name: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: ''
};

const FIELD_CODES = {
  INVALID_NAME: 'name',
  INVALID_USERNAME: 'username',
  USERNAME_TAKEN: 'username',
  INVALID_EMAIL: 'email',
  EMAIL_TAKEN: 'email',
  WEAK_PASSWORD: 'password',
  PASSWORD_MISMATCH: 'confirmPassword'
};

const PASSWORD_REQUIREMENTS = [
  ['minLength', 'At least 8 characters'],
  ['uppercase', 'An uppercase letter'],
  ['lowercase', 'A lowercase letter'],
  ['number', 'A number'],
  ['special', 'A special character']
];

export default function RegistrationPage() {
  const { user, ready } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [touched, setTouched] = useState({});
  const [attempted, setAttempted] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const navigate = useNavigate();
  const passwordRequirements = getPasswordRequirements(form.password);

  if (!ready) return <div className="auth-loading"><span className="spinner spinner-dark" /> Checking your secure session…</div>;
  if (user) return <Navigate to="/" replace />;

  function updateErrors(nextForm, nextTouched = touched) {
    const allErrors = validateRegistrationInput(nextForm).errors;
    setErrors(Object.fromEntries(
      Object.entries(allErrors).filter(([field]) => attempted || nextTouched[field])
    ));
  }

  function handleChange(field, value) {
    const nextForm = { ...form, [field]: value };
    setForm(nextForm);
    setServerError('');
    if (attempted || touched[field] || (field === 'password' && touched.confirmPassword)) {
      updateErrors(nextForm);
    }
  }

  function handleBlur(field) {
    const nextTouched = { ...touched, [field]: true };
    setTouched(nextTouched);
    updateErrors(form, nextTouched);
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;

    setAttempted(true);
    const { errors: validationErrors, values } = validateRegistrationInput(form);
    setErrors(validationErrors);
    setServerError('');
    if (Object.keys(validationErrors).length > 0) return;

    submitting.current = true;
    setLoading(true);
    try {
      await api.post('/auth/register', values);
      setForm(INITIAL_FORM);
      navigate('/login', {
        replace: true,
        state: { notice: 'Your account has been created successfully. Sign in with your new username and password.' }
      });
    } catch (requestError) {
      const code = requestError.response?.data?.error?.code;
      const field = FIELD_CODES[code];
      if (field) {
        setErrors((current) => ({ ...current, [field]: getErrorMessage(requestError) }));
      } else {
        setServerError(getErrorMessage(requestError));
      }
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }

  function fieldError(field) {
    return errors[field] && <div className="field-error" id={`${field}-error`} role="alert">{errors[field]}</div>;
  }

  return (
    <main className="login-screen">
      <section className="login-story">
        <div className="login-story-inner">
          <Brand />
          <div className="story-copy">
            <div className="eyebrow"><Sparkles size={14} /> YOUR MONEY, IN MOTION</div>
            <h1>Banking that<br />moves <em>with you.</em></h1>
            <p>A considered, secure banking experience. Your everyday money, made effortless.</p>
            <div className="story-points">
              <div><span className="point-icon"><ShieldCheck size={18} /></span><span><b>Protected by design</b><small>Your security is always the priority.</small></span></div>
              <div><span className="point-icon"><ArrowRight size={18} /></span><span><b>Two-step access</b><small>Application sign-in, then your ATM card.</small></span></div>
            </div>
          </div>
          <div className="story-bottom">NORTHSTAR FINANCIAL <span>·</span> DEMONSTRATION EXPERIENCE</div>
        </div>
      </section>
      <section className="login-panel registration-panel">
        <div className="registration-form-wrap">
          <div className="login-mobile-brand"><Brand /></div>
          <div className="form-heading">
            <div className="eyebrow">CREATE YOUR ACCOUNT</div>
            <h2>Join Northstar.</h2>
            <p>Set up your secure application account.</p>
          </div>
          <form onSubmit={submit} noValidate>
            <label className="field-label" htmlFor="full-name">Full Name</label>
            <div className="input-wrap">
              <input id="full-name" name="name" value={form.name} onChange={(event) => handleChange('name', event.target.value)} onBlur={() => handleBlur('name')} autoComplete="name" maxLength={80} required placeholder="Enter your full name" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'name-error' : undefined} />
            </div>
            {fieldError('name')}

            <label className="field-label registration-field-label" htmlFor="new-username">Username</label>
            <div className="input-wrap">
              <input id="new-username" name="username" value={form.username} onChange={(event) => handleChange('username', event.target.value)} onBlur={() => handleBlur('username')} autoComplete="username" maxLength={32} required placeholder="Choose a username" aria-invalid={Boolean(errors.username)} aria-describedby={errors.username ? 'username-error' : undefined} />
            </div>
            {fieldError('username')}

            <label className="field-label registration-field-label" htmlFor="email">Email Address</label>
            <div className="input-wrap">
              <input id="email" name="email" type="email" value={form.email} onChange={(event) => handleChange('email', event.target.value)} onBlur={() => handleBlur('email')} autoComplete="email" maxLength={254} required placeholder="you@example.com" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? 'email-error' : undefined} />
            </div>
            {fieldError('email')}

            <label className="field-label registration-field-label" htmlFor="new-password">Password</label>
            <div className="input-wrap">
              <input id="new-password" name="password" type={showPassword ? 'text' : 'password'} value={form.password} onChange={(event) => handleChange('password', event.target.value)} onBlur={() => handleBlur('password')} autoComplete="new-password" maxLength={128} required placeholder="Create a strong password" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? 'password-error' : 'password-requirements'} />
              <button type="button" className="password-toggle" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Hide password' : 'Show password'} aria-pressed={showPassword}>
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {fieldError('password')}
            <ul className="password-requirements" id="password-requirements" aria-label="Password requirements">
              {PASSWORD_REQUIREMENTS.map(([key, label]) => (
                <li key={key} className={passwordRequirements[key] ? 'requirement-met' : ''}>
                  <span aria-hidden="true">{passwordRequirements[key] ? '✓' : '○'}</span> {label}
                </li>
              ))}
            </ul>

            <label className="field-label registration-field-label" htmlFor="confirm-password">Confirm Password</label>
            <div className="input-wrap">
              <input id="confirm-password" name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} value={form.confirmPassword} onChange={(event) => handleChange('confirmPassword', event.target.value)} onBlur={() => handleBlur('confirmPassword')} autoComplete="new-password" maxLength={128} required placeholder="Enter your password again" aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={errors.confirmPassword ? 'confirmPassword-error' : undefined} />
              <button type="button" className="password-toggle" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} aria-pressed={showConfirmPassword}>
                {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {fieldError('confirmPassword')}

            {serverError && <div className="error-banner" role="alert">{serverError}</div>}
            <button type="submit" className="button button-primary login-submit" disabled={loading}>
              {loading ? <><span className="spinner" /> Creating account…</> : <>Create Account <ArrowRight size={18} /></>}
            </button>
          </form>
          <div className="auth-switch">Already have an account? <Link to="/login">Sign In</Link></div>
          <div className="login-security"><ShieldCheck size={15} /> Protected with bank-grade security</div>
        </div>
        <footer className="login-footer registration-footer">DEMO ONLY · NO REAL BANKING SERVICES <span>© 2026 Northstar</span></footer>
      </section>
    </main>
  );
}
