import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, MessageSquareText, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { isValidIndianMobileNumber } from '../../../shared/cardValidation.mjs';
import api, { getErrorMessage } from '../services/api.js';

export default function MobileVerificationPage() {
  const [card, setCard] = useState(null);
  const [mobileNumber, setMobileNumber] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/cards/my-card')
      .then(({ data }) => setCard(data.card))
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);

  async function submit(event) {
    event.preventDefault();
    if (!isValidIndianMobileNumber(mobileNumber)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/cards/verify-mobile', { mobileNumber });
      navigate('/atm/verify-otp', {
        state: {
          mobileNumber,
          maskedMobileNumber: data.mobileNumber,
          mockOtp: data.mockOtp,
          deliveryMode: data.deliveryMode,
          cooldownSeconds: data.cooldownSeconds
        }
      });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-page">
      <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to overview</Link>
      <section className="card-form-card">
        <div className="transaction-icon"><MessageSquareText size={22} /></div>
        <div className="eyebrow">STEP 1 OF 2 · MOBILE VERIFICATION</div>
        <h1>Verify your mobile.</h1>
        <p className="transaction-intro">Enter the 10-digit number registered with your ATM card. We’ll send a one-time code to {card?.mobileNumber || 'your registered number'}.</p>
        {card && <div className="verification-card"><CreditCard size={17} /><span>{card.cardNumber} · {card.cardholderName}</span></div>}
        {!card && !error && <div className="notice-banner">Register an ATM card before verifying a mobile number. <Link to="/cards/add">Add a card</Link></div>}
        <form onSubmit={submit} noValidate>
          <label className="field-label" htmlFor="verify-mobile">Registered 10-digit mobile number</label>
          <div className="input-wrap"><input id="verify-mobile" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={mobileNumber} onChange={(event) => { setMobileNumber(event.target.value.replace(/\D/g, '').slice(0, 10)); setError(''); }} required placeholder="Enter your registered number" /></div>
          {error && <div className="error-banner" role="alert">{error}</div>}
          <button type="submit" className="button button-primary login-submit" disabled={loading || !card}>
            {loading ? <><span className="spinner" /> Sending code…</> : <>Send verification code <ArrowRight size={18} /></>}
          </button>
        </form>
        <div className="login-security"><ShieldCheck size={15} /> Code expires in 5 minutes · limited verification attempts</div>
      </section>
    </div>
  );
}
