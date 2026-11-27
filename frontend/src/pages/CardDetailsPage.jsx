import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CreditCard, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import api, { getErrorMessage } from '../services/api.js';

export default function CardDetailsPage() {
  const [card, setCard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/cards/my-card')
      .then(({ data }) => setCard(data.card))
      .catch((requestError) => setError(getErrorMessage(requestError)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="card-page">
      <Link to="/" className="back-link"><ArrowLeft size={16} /> Back to overview</Link>
      <div className="page-heading">
        <div><div className="eyebrow"><CreditCard size={14} /> CARD MANAGEMENT</div><h1>Your ATM card</h1><p>Review the card linked to your application account.</p></div>
      </div>
      {loading && <div className="table-state"><span className="spinner spinner-dark" /> Loading card details…</div>}
      {error && <div className="error-banner" role="alert">{error}</div>}
      {!loading && !error && !card && (
        <section className="card-detail-card empty-card">
          <span className="action-icon action-withdraw"><CreditCard size={22} /></span>
          <h2>No ATM card registered</h2>
          <p>Register a card to verify its mobile number and start using ATM services.</p>
          <Link to="/cards/add" className="button button-primary">Add ATM card <ArrowRight size={16} /></Link>
        </section>
      )}
      {!loading && card && (
        <section className="card-detail-card">
          <div className="card-detail-visual">
            <div className="card-visual-top"><span>NORTHSTAR</span><CreditCard size={22} /></div>
            <div className="card-visual-number">{card.cardNumber}</div>
            <div className="card-visual-bottom"><span>{card.cardholderName}</span><span>VALID THRU {card.expiryDate}</span></div>
          </div>
          <div className="card-facts">
            <div><span>Registered mobile</span><b>{card.mobileNumber}</b></div>
            <div><span>Card status</span><b className={`card-status status-${card.status}`}>{card.status}</b></div>
            <div><span>Expiry date</span><b>{card.expiryDate}</b></div>
          </div>
          <div className="card-detail-note"><ShieldCheck size={17} /><span>Your complete card number and PIN are not displayed or returned by the API.</span></div>
          <div className="card-detail-actions">
            <Link to="/atm/verify-mobile" className="button button-primary">Verify mobile number <ArrowRight size={16} /></Link>
            <Link to="/atm/change-pin" className="button button-secondary">Change PIN</Link>
          </div>
        </section>
      )}
    </div>
  );
}
