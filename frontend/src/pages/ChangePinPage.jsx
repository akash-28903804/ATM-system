import { useState } from 'react';
import { ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api.js';
import { isValidAtmPin } from '../../../shared/cardValidation.mjs';

export default function ChangePinPage() {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  async function submit(event) {
    event.preventDefault();
    if (!isValidAtmPin(currentPin) || !isValidAtmPin(newPin)) {
      setError('ATM PIN must contain exactly 4 digits.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      await api.put('/cards/change-pin', { currentPin, newPin });
      setCurrentPin('');
      setNewPin('');
      setSuccess('Your ATM PIN has been changed securely.');
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card-page">
      <Link to="/atm" className="back-link"><ArrowLeft size={16} /> Back to ATM menu</Link>
      <section className="card-form-card">
        <div className="transaction-icon"><LockKeyhole size={22} /></div>
        <div className="eyebrow">SECURITY SETTINGS</div>
        <h1>Change your ATM PIN.</h1>
        <p className="transaction-intro">Enter your current PIN and choose a new four-digit PIN.</p>
        <form onSubmit={submit} noValidate>
          <label className="field-label" htmlFor="current-pin">Current ATM PIN</label>
          <div className="input-wrap"><input id="current-pin" type="password" inputMode="numeric" autoComplete="off" minLength={4} maxLength={4} pattern="[0-9]{4}" value={currentPin} onChange={(event) => setCurrentPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required placeholder="Enter your 4-digit current PIN" /></div>
          <label className="field-label card-form-label" htmlFor="new-pin">New ATM PIN</label>
          <div className="input-wrap"><input id="new-pin" type="password" inputMode="numeric" autoComplete="new-password" minLength={4} maxLength={4} pattern="[0-9]{4}" value={newPin} onChange={(event) => setNewPin(event.target.value.replace(/\D/g, '').slice(0, 4))} required placeholder="Choose a new 4-digit PIN" /></div>
          {error && <div className="error-banner" role="alert">{error}</div>}
          {success && <div className="success-banner" role="status">{success}</div>}
          <button type="submit" className="button button-primary login-submit" disabled={loading}>
            {loading ? <><span className="spinner" /> Updating PIN…</> : <>Update ATM PIN <ArrowRight size={18} /></>}
          </button>
        </form>
        <button type="button" className="text-button" onClick={() => navigate('/cards')}>View card details</button>
      </section>
    </div>
  );
}
