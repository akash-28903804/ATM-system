import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import api, { getErrorMessage } from '../services/api.js';

const currency = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
const dateTime = (value) => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export default function HistoryPage() {
  const [data, setData] = useState({ transactions: [], page: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get('/transactions/history', { params: { page, limit: 10 } })
      .then(({ data: response }) => { if (active) { setData(response); setError(''); } })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page]);

  const pages = Math.max(1, Math.ceil(data.total / 10));

  return (
    <div className="history-page">
      <div className="page-heading">
        <div><div className="eyebrow"><Clock3 size={14} /> YOUR ACCOUNT</div><h1>Transaction history</h1><p>A clear view of your account activity.</p></div>
        <div className="history-count">{data.total} {data.total === 1 ? 'transaction' : 'transactions'}</div>
      </div>
      {error && <div className="error-banner" role="alert">{error}</div>}
      <section className="history-card">
        <div className="history-card-heading"><div><h2>All activity</h2><p>Recent transactions on your account</p></div><div className="history-secure"><span className="secure-dot" /> SECURE HISTORY</div></div>
        {loading ? <div className="table-state"><span className="spinner spinner-dark" /> Loading your transactions…</div> : data.transactions.length === 0 ? (
          <div className="empty-state"><span className="empty-icon"><Clock3 size={23} /></span><b>No transactions yet</b><span>Your deposits and withdrawals will appear here.</span></div>
        ) : (
          <>
            <div className="table-scroll"><table><thead><tr><th>TRANSACTION</th><th>REFERENCE</th><th>DATE & TIME</th><th>STATUS</th><th className="align-right">AMOUNT</th><th className="align-right">BALANCE AFTER</th></tr></thead><tbody>
              {data.transactions.map((transaction) => {
                const withdrawal = transaction.type === 'withdrawal';
                return <tr key={transaction.transactionId}>
                  <td><span className={`transaction-type-icon ${withdrawal ? 'withdraw-type' : 'deposit-type'}`}>{withdrawal ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}</span><span className="transaction-type-text"><b>{withdrawal ? 'Cash withdrawal' : 'Cash deposit'}{transaction.status === 'failed' ? <small>{transaction.failureReason}</small> : null}</b></span></td>
                  <td className="ref-cell">{transaction.transactionId.slice(0, 12)}…</td>
                  <td className="date-cell">{dateTime(transaction.createdAt)}</td>
                  <td><span className={`status-pill status-${transaction.status}`}><i />{transaction.status}</span></td>
                  <td className={`align-right amount-cell ${withdrawal ? 'amount-negative' : 'amount-positive'}`}>{withdrawal ? '−' : '+'}{currency(transaction.amount)}</td>
                  <td className="align-right balance-cell">{transaction.updatedBalance == null ? '—' : currency(transaction.updatedBalance)}</td>
                </tr>;
              })}
            </tbody></table></div>
            <div className="pagination"><span>Showing {(page - 1) * 10 + 1}–{Math.min(page * 10, data.total)} of {data.total}</span><div><button className="icon-button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} aria-label="Previous page"><ChevronLeft size={18} /></button><span>Page {page} of {pages}</span><button className="icon-button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)} aria-label="Next page"><ChevronRight size={18} /></button></div></div>
          </>
        )}
      </section>
    </div>
  );
}
