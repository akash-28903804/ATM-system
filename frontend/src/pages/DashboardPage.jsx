import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CreditCard, LogOut, ShieldCheck, Sparkles } from 'lucide-react';
import api, { getErrorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage() {
  const { user, signOut } = useAuth();
  const [card, setCard] = useState(null);
  const [cardLoading, setCardLoading] = useState(true);
  const [cardError, setCardError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/cards/my-card')
      .then(({ data }) => setCard(data.card))
      .catch((requestError) => setCardError(getErrorMessage(requestError)))
      .finally(() => setCardLoading(false));
  }, []);

  async function logout() {
    const error = await signOut();
    const notice = error
      ? `Signed out on this device. ${getErrorMessage(error)}`
      : 'You have been signed out securely.';
    navigate('/login', { replace: true, state: { notice } });
  }

  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><Sparkles size={14} /> YOUR FINANCIAL SPACE</div>
          <h1>Welcome, {user?.name?.split(' ')[0] || user?.username}.</h1>
          <p>Your application account and ATM card details are available here.</p>
        </div>
        <div className="date-chip"><span className="secure-dot" /> APPLICATION SIGNED IN</div>
      </div>
      <section className="balance-card dashboard-welcome-card">
        <div className="balance-card-glow" />
        <div className="balance-top">
          <span className="balance-label"><span className="balance-dot" /> SECURE APPLICATION SESSION</span>
          <span className="balance-lock"><ShieldCheck size={14} /> BANK-GRADE SECURITY</span>
        </div>
        <div className="welcome-card-title">{card ? 'Your account is ready for secure banking.' : 'Add your ATM card to get started.'}</div>
        <div className="balance-bottom">
          <span><CreditCard size={16} /> {card ? `${card.cardNumber} · ${card.mobileNumber}` : 'Your ATM card is required for banking operations.'}</span>
        </div>
      </section>
      {cardError && <div className="error-banner" role="alert">{cardError}</div>}
      {cardLoading && <div className="table-state"><span className="spinner spinner-dark" /> Loading your card details…</div>}
      {card && (
        <section className="profile-summary-card">
          <div><div className="eyebrow">USER PROFILE</div><h2>{user?.name}</h2><p>{user?.email} · @{user?.username}</p></div>
          <div className="profile-card-details"><span>ATM card · {card.cardNumber}</span><span>Registered mobile · {card.mobileNumber}</span><span>Expiry · {card.expiryDate} · <b className={`card-status status-${card.status}`}>{card.status}</b></span></div>
          <Link to="/cards" className="text-button profile-card-link">View card details <ArrowRight size={14} /></Link>
        </section>
      )}
      <div className="section-title-row"><div><div className="eyebrow">GET STARTED</div><h2>Choose what you’d like to do.</h2></div></div>
      <div className="action-grid dashboard-action-grid">
        <Link to={card ? '/atm/verify-mobile' : '/cards/add'} className="action-card">
          <span className="action-icon action-withdraw"><CreditCard size={22} /></span>
          <span className="action-copy"><b>{card ? 'Verify and start ATM session' : 'Add ATM card'}</b><small>{card ? 'Confirm your registered mobile number to continue' : 'Register a card to enable ATM services'}</small></span>
          <ArrowRight className="action-arrow" size={18} />
        </Link>
        <Link to="/cards" className="action-card">
          <span className="action-icon action-history"><ShieldCheck size={21} /></span>
          <span className="action-copy"><b>Card details</b><small>Review your masked card and mobile number</small></span>
          <ArrowRight className="action-arrow" size={18} />
        </Link>
        <button className="action-card dashboard-logout-card" onClick={logout}>
          <span className="action-icon action-history"><LogOut size={21} /></span>
          <span className="action-copy"><b>Sign out</b><small>End your application session securely</small></span>
          <ArrowRight className="action-arrow" size={18} />
        </button>
      </div>
      <div className="dashboard-bottom-note"><ShieldCheck size={17} /><span><b>Two-step protection.</b> Verify your registered mobile number and authenticate your ATM card before banking.</span></div>
    </div>
  );
}
