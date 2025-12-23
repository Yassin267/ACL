import React, { useEffect, useState } from 'react';
import { listLoyaltyVendors } from '../../api/vendor.js';
import Card from '../../components/ui/Card.jsx';
import Spinner from '../../components/Spinner.jsx';

export default function LoyaltyVendors(){
  const [loading, setLoading] = useState(false);
  const [vendors, setVendors] = useState([]);
  const [err, setErr] = useState('');

  async function load(){
    try{
      setLoading(true);
      const r = await listLoyaltyVendors();
      setVendors(r.vendors || []);
    }catch(e){ console.error(e); setErr('Failed to load loyalty vendors'); }
    finally{ setLoading(false); }
  }

  useEffect(()=>{ load(); }, []);

  return (
    <div className="grid" style={{gap:12}}>
      <h2>GUC Loyalty Partners</h2>
      <div className="small muted">Vendors participating in the loyalty program (discounts, promo codes and their terms).</div>
      {loading && <Spinner/>}
      {err && <div className="card"><div className="small muted">{err}</div></div>}

      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(300px,1fr))',gap:12}}>
        {vendors.map(v => (
          <Card key={v.id}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'start',gap:12}}>
              <div>
                <div style={{fontWeight:700}}>{v.displayName}</div>
                <div className="small muted">Discount: <strong>{v.discountRate}%</strong>{v.promoCode ? ` • Promo: ${v.promoCode}` : ''}</div>
                {v.termsText && <div style={{marginTop:8,whiteSpace:'pre-wrap'}} className="small muted">{v.termsText}</div>}
              </div>
              <div className="small muted">Joined: {v.appliedAt ? new Date(v.appliedAt).toLocaleDateString() : '—'}</div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
