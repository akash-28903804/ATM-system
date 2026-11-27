import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CircleDollarSign, ShieldCheck } from 'lucide-react';
import api, { getErrorMessage } from '../services/api.js';

const presets = [500, 1000, 2000, 5000];
const formatMoney = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

export default function TransactionPage({ type }) {
  const isWithdrawal = type === 'withdrawal';
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const idempotencyKey = useRef(crypto.randomUUID());
  const navigate = useNavigate();

  function updateAmount(value) {
    setAmount(value);
    setError('');
    setResult(null);
    idempotencyKey.current = crypto.randomUUID();
  }

  async function submit(event) {
    event.preventDefault();
    if (!amount || !Number.isSafeInteger(Number(amount)) || Number(amount) <= 0) {
      setError('Enter an amount greater than ₹0.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post(`/transactions/${isWithdrawal ? 'withdraw' : 'deposit'}`, { amount: Number(amount) }, {
        headers: { 'Idempotency-Key': idempotencyKey.current }
      });
      setResult(data.transaction);
    } catch (requestError) {
      setResult(requestError.response?.data?.transaction || null);
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  if (result?.status === 'success') {
    return (
      <div className="transaction-page">
        <div className="result-card success-result">
          <div className="result-icon"><Check size={27} /></div>
          <div className="eyebrow">TRANSACTION COMPLETE</div>
          <h1>{isWithdrawal ? 'Cash is on its way.' : 'Deposit confirmed.'}</h1>
          <p>{isWithdrawal ? 'Please collect your cash from the dispenser.' : 'Your account has been credited successfully.'}</p>
          <div className="receipt">
            <div><span>Amount</span><b>{formatMoney(result.amount)}</b></div>
            <div><span>Updated balance</span><b>{formatMoney(result.updatedBalance)}</b></div>
            <div><span>Reference</span><b className="reference">{result.transactionId}</b></div>
            {result.dispensedNotes && <div><span>Notes dispensed</span><b>{Object.entries(result.dispensedNotes).filter(([, count]) => count).map(([denomination, count]) => `₹${denomination} × ${count}`).join(', ')}</b></div>}
          </div>
          <Link to="/atm" className="button button-primary result-button">Back to ATM menu <ArrowRight size={17} /></Link>
          <button className="text-button" onClick={() => navigate('/atm/history')}>View transaction history</button>
        </div>
      </div>
    );
  }

  return (
    <div className="transaction-page">
      <Link to="/atm" className="back-link"><ArrowLeft size={16} /> Back to ATM menu</Link>
      <div className="transaction-layout">
        <div className="transaction-form-card">
          <div className="transaction-icon"><CircleDollarSign size={22} /></div>
          <div className="eyebrow">{isWithdrawal ? 'CASH WITHDRAWAL' : 'CASH DEPOSIT'}</div>
          <h1>{isWithdrawal ? 'How much do you need?' : 'Add to your account.'}</h1>
          <p className="transaction-intro">{isWithdrawal ? 'Choose an amount or enter a custom withdrawal.' : 'Enter the amount of cash you would like to deposit.'}</p>
          <form onSubmit={submit}>
            {isWithdrawal && <div className="amount-presets" aria-label="Suggested withdrawal amounts">{presets.map((preset) => <button key={preset} type="button" className={`preset-button ${Number(amount) === preset ? 'selected' : ''}`} onClick={() => updateAmount(String(preset))}>{formatMoney(preset)}</button>)}</div>}
            <label htmlFor="transaction-amount" className="field-label">Amount in Indian rupees</label>
            <div className="amount-input-wrap"><span>₹</span><input id="transaction-amount" type="number" min="1" step="1" inputMode="numeric" placeholder="0" value={amount} onChange={(event) => updateAmount(event.target.value)} autoFocus /><span className="amount-suffix">INR</span></div>
            {isWithdrawal && <div className="input-hint">Withdrawals must be in multiples of ₹100.</div>}
            {error && <div className="error-banner" role="alert">{error}</div>}
            {result?.status === 'failed' && <div className="failure-detail">No money was moved. Reference: {result.transactionId}</div>}
            <div className="transaction-actions">
              <Link to="/atm" className="button button-secondary">Cancel</Link>
              <button type="submit" className="button button-primary" disabled={loading || !amount}>{loading ? <><span className="spinner" /> Processing…</> : <>Confirm {isWithdrawal ? 'withdrawal' : 'deposit'} <ArrowRight size={17} /></>}</button>
            </div>
          </form>
        </div>
        <aside className="transaction-aside">
          <div className="aside-note"><span className="aside-note-icon"><ShieldCheck size={18} /></span><div><b>Safe & secure</b><p>Your transaction is protected with secure, encrypted processing.</p></div></div>
          <div className="aside-note"><span className="aside-note-icon"><Check size={18} /></span><div><b>Instant confirmation</b><p>We'll confirm your transaction as soon as it's complete.</p></div></div>
          <div className="demo-warning">DEMONSTRATION ONLY<br /><span>No real funds are transferred.</span></div>
        </aside>
      </div>
    </div>
  );
}
