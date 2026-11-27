import { CircleDollarSign } from 'lucide-react';

export default function Brand({ compact = false }) {
  return (
    <div className={`brand ${compact ? 'brand-compact' : ''}`}>
      <span className="brand-mark"><CircleDollarSign size={22} strokeWidth={1.8} /></span>
      {!compact && <span className="brand-name">northstar<span>®</span></span>}
    </div>
  );
}
