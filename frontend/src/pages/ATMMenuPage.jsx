import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Clock3, CreditCard, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value ?? 0);

export default function ATMMenuPage() {
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [card, setCard] = useState(null);
  const { setAtmSession } = useAuth();
  const navigate = useNavigate();

  async function refreshBalance(showConfirmation = false) {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/account/balance');
      setBalance(data);
      setConfirmed(showConfirmation);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshBalance();
    api.get('/cards/my-card')
      .then(({ data }) => setCard(data.card))
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, []);

  async function endSession() {
    setError('');
    try {
      await api.post('/atm/end-session');
      setAtmSession(null);
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  return (
    <div className="dashboard-page atm-menu-page">
      <div className="page-heading">
        <div><div className="eyebrow"><CreditCard size={14} /> ATM SESSION</div><h1>Your ATM menu</h1><p>Your card is verified. Choose a secure banking service.</p></div>
        <button className="button button-secondary end-session-button" onClick={endSession}>End ATM Session</button>
      </div>
      <section className="balance-card">
        <div className="balance-card-glow" />
        <div className="balance-top"><span className="balance-label"><span className="balance-dot" /> AVAILABLE BALANCE</span><span className="balance-lock"><ShieldCheck size={14} /> SECURE ACCOUNT</span></div>
        <div className="balance-amount" aria-live="polite">{loading && balance === null ? <span className="balance-loading" /> : money(balance?.availableBalance)}</div>
        <div className="balance-bottom">
          <span><CreditCard size={16} /> Account ending in {balance?.accountNumber?.slice(-4) || '—'}</span>
          <button className="refresh-button" onClick={() => refreshBalance(true)} disabled={loading}><RefreshCw size={15} className={loading ? 'spin' : ''} /> Balance inquiry</button>
        </div>
      </section>
      {error && <div className="error-banner" role="alert">{error}</div>}
      {confirmed && <div className="success-banner" role="status">Balance inquiry confirmed · Updated just now</div>}
      {card && (
        <section className="atm-card-summary">
          <div className="action-icon action-withdraw"><CreditCard size={20} /></div>
          <div><span className="eyebrow">VERIFIED ATM CARD</span><b>{card.cardNumber} · {card.cardholderName}</b><small>Registered mobile {card.mobileNumber}</small></div>
          <Link to="/cards" className="text-button">Card details</Link>
        </section>
      )}
      <div className="section-title-row"><div><div className="eyebrow">ATM SERVICES</div><h2>What would you like to do?</h2></div></div>
      <div className="action-grid">
        <Link to="/atm/withdraw" className="action-card"><span className="action-icon action-withdraw"><ArrowUpRight size={22} /></span><span className="action-copy"><b>Cash withdrawal</b><small>Withdraw cash from your account</small></span><ArrowRight className="action-arrow" size={18} /></Link>
        <Link to="/atm/deposit" className="action-card"><span className="action-icon action-deposit"><ArrowDownLeft size={22} /></span><span className="action-copy"><b>Cash deposit</b><small>Deposit cash to your account</small></span><ArrowRight className="action-arrow" size={18} /></Link>
        <Link to="/atm/history" className="action-card"><span className="action-icon action-history"><Clock3 size={22} /></span><span className="action-copy"><b>Transaction history</b><small>Review your account activity</small></span><ArrowRight className="action-arrow" size={18} /></Link>
        <Link to="/atm/change-pin" className="action-card"><span className="action-icon action-history"><KeyRound size={22} /></span><span className="action-copy"><b>Change ATM PIN</b><small>Update your secure four-digit card PIN</small></span><ArrowRight className="action-arrow" size={18} /></Link>
      </div>
      <div className="dashboard-bottom-note"><ShieldCheck size={17} /><span><b>ATM session is active.</b> This session expires automatically for your security.</span></div>
    </div>
  );
}
