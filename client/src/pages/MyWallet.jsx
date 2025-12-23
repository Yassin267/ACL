import { useEffect, useState } from 'react';
import { profile } from '../api/me.js';
import { Link } from 'react-router-dom';
import Spinner from '../components/Spinner.jsx';
import SkeletonCard from '../components/SkeletonCard.jsx';
import TransactionList from '../components/TransactionList.jsx';

export default function MyWallet(){
  const [loading,setLoading] = useState(true);
  const [user,setUser] = useState(null);
  const [error,setError] = useState(null);
  const [sortBy, setSortBy] = useState('date');
  const [sortDir, setSortDir] = useState('desc');

  useEffect(()=>{
    let mounted = true;
    profile().then(data=>{
      if(!mounted) return;
      setUser(data.user);
      setLoading(false);
    }).catch(e=>{ if(mounted){ setError(e.message||'Failed to load profile'); setLoading(false); } });
    return ()=> mounted = false;
  },[]);

    if(loading) return <Spinner label="Loading wallet..."/>;

  if(error) return <div className="card bad">Error loading wallet: {error}</div>;

  const bal = Number(user?.walletBalance || 0);
  const transactions = user?.transactions || user?.walletTransactions || [];

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <h2>My Wallet</h2>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
          <div>
            <div className="small">Current balance</div>
            <div style={{fontSize:28,fontWeight:800,marginTop:6}}>${bal.toFixed(2)}</div>
            <div className="small" style={{marginTop:6}}>Last updated: {new Date(user?.updatedAt || Date.now()).toLocaleString()}</div>
          </div>
          <div style={{display:'flex',gap:8,alignItems:'center'}}>
            <label className="small" htmlFor="tx-sort">Sort</label>
            <select id="tx-sort" className="tx-sort" value={sortBy + '|' + sortDir} onChange={(e)=>{
              const [by,dir] = e.target.value.split('|'); setSortBy(by); setSortDir(dir);
            }} aria-label="Sort transactions">
              <option value="date|desc">Date — Newest first</option>
              <option value="date|asc">Date — Oldest first</option>
              <option value="amount|desc">Amount — Largest first</option>
              <option value="amount|asc">Amount — Smallest first</option>
            </select>
            <Link to="/registrations"><button type="button">View my registrations</button></Link>
          </div>
        </div>
      </div>

      {/* sort transactions client-side for display, then split into payments and credits */}
      {(() => {
        const copy = Array.isArray(transactions) ? [...transactions] : [];
        const dir = sortDir === 'asc' ? 1 : -1;
        copy.sort((a,b)=>{
          if (sortBy === 'amount') {
            // sort by absolute amount so charges (negative) don't invert order
            const aa = Math.abs(Number(a.amount || 0));
            const bb = Math.abs(Number(b.amount || 0));
            return (aa - bb) * dir;
          }
          // date
          const da = new Date(a.createdAt || a.date || a.timestamp || 0).getTime() || 0;
          const db = new Date(b.createdAt || b.date || b.timestamp || 0).getTime() || 0;
          return (da - db) * dir;
        });

        // split into debits (payments/charges) and credits (refunds/topups)
        const payments = copy.filter(t => Number(t.amount || 0) < 0 || (t.type && t.type.toLowerCase().includes('payment')));
        const credits = copy.filter(t => Number(t.amount || 0) >= 0 && !(t.type && t.type.toLowerCase().includes('payment')));

        return (
          <>
            <TransactionList title={`Payments (${payments.length})`} transactions={payments.slice(0,10)} emptyMessage="No payments yet." />
            <div style={{height:8}}/>
            <TransactionList title={`Credits / Refunds (${credits.length})`} transactions={credits.slice(0,10)} emptyMessage="No credits or refunds." />
          </>
        );
      })()}

      {(!transactions || transactions.length===0) && (
        <div className="card small empty">No transactions to show. Your balance reflects completed payments and refunds.</div>
      )}
    </div>
  );
}
