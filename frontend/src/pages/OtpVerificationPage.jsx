import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, RefreshCw, ShieldCheck } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api.js';

export default function OtpVerificationPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [mockOtp, setMockOtp] = useState(location.state?.mockOtp);
  const [secondsLeft, setSecondsLeft] = useState(location.state?.cooldownSeconds ?? 60);
  const mobileNumber = location.state?.mobileNumber;

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timer = window.setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  async function submit(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await api.post('/cards/verify-otp', { otp });
      navigate('/atm/authenticate', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setOtp('');
    } finally {
      setLoading(false);
    }
  }

  async function resend() {
    if (!mobileNumber) {
      setError('Return to mobile verification and enter your registered number again.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/cards/resend-otp', { mobileNumber });
      setMockOtp(data.mockOtp);
      setSecondsLeft(data.cooldownSeconds);
      setOtp('');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-page">
      <Link to="/atm/verify-mobile" className="back-link"><ArrowLeft size={16} /> Change mobile number</Link>
      <section className="card-form-card">
        <div className="transaction-icon"><ShieldCheck size={22} /></div>
        <div className="eyebrow">STEP 2 OF 2 · OTP VERIFICATION</div>
        <h1>Enter your verification code.</h1>
        <p className="transaction-intro">We sent a six-digit code to {location.state?.maskedMobileNumber || 'your registered mobile number'}.</p>
        {mockOtp && <div className="mock-otp-notice"><b>Development mock OTP</b><span>{mockOtp}</span><small>SMS gateway is not configured. This code is shown only in development.</small></div>}
        <form onSubmit={submit} noValidate>
          <label className="field-label" htmlFor="verification-code">6-digit one-time code</label>
          <div className="input-wrap"><input id="verification-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => { setOtp(event.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }} required placeholder="Enter the code" /></div>
          {error && <div className="error-banner" role="alert">{error}</div>}
          <button type="submit" className="button button-primary login-submit" disabled={loading || !mobileNumber}>
            {loading ? <><span className="spinner" /> Verifying…</> : <>Verify and continue <ArrowRight size={18} /></>}
          </button>
        </form>
        <button type="button" className="text-button otp-resend" disabled={loading || secondsLeft > 0} onClick={resend}>
          <RefreshCw size={14} /> {secondsLeft > 0 ? `Request another code in ${secondsLeft}s` : 'Resend verification code'}
        </button>
        <div className="login-security"><ShieldCheck size={15} /> Your ATM services stay locked until verification succeeds</div>
      </section>
    </div>
  );
}
