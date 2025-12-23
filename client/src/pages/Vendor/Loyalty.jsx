import React, { useEffect, useState } from 'react';
import * as vendorApi from '../../api/vendor.js';
import { useToast } from '../../context/ToastContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Input from '../../components/ui/Input.jsx';
import Card from '../../components/ui/Card.jsx';

export default function Loyalty(){
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [loyalty, setLoyalty] = useState(null);

  const [discountRate, setDiscountRate] = useState(10);
  const [promoCode, setPromoCode] = useState('');
  const [termsText, setTermsText] = useState('Only on weekends');
  const [submitting, setSubmitting] = useState(false);

  async function load(){
    try{
      setLoading(true);
      const r = await vendorApi.getLoyalty();
      setLoyalty(r.loyalty || null);
    }catch(e){ console.error(e); showToast('Failed to load loyalty status', 'error'); }
    finally{ setLoading(false); }
  }

  useEffect(()=>{ load(); }, []);

  async function handleApply(e){
    e.preventDefault();
    const dr = Number(discountRate);
    const terms = String(termsText || '').trim();
    if(!terms){ showToast('You must write your terms & conditions', 'error'); return; }
    if(terms.length > 2000){ showToast('Terms text is too long', 'error'); return; }
    if(!Number.isFinite(dr) || dr < 0 || dr > 100){ showToast('Invalid discount rate', 'error'); return; }
    try{
      setSubmitting(true);
      const res = await vendorApi.applyLoyalty({ discountRate: dr, promoCode: promoCode || null, termsText: terms });
      showToast('✅ Applied to loyalty program', 'success');
      setLoyalty(res.loyalty || null);
    }catch(err){
      const errorMsg = err?.response?.data?.message || err?.message || 'Failed to apply';
      showToast(errorMsg, 'error');
      console.error('Apply error', err);
    }finally{ setSubmitting(false); }
  }

  async function handleCancel(){
    if(!window.confirm('Cancel participation in the loyalty program?')) return;
    try{
      setSubmitting(true);
      await vendorApi.cancelLoyalty();
      showToast('✅ Loyalty participation cancelled', 'success');
      await load();
    }catch(err){
      const errorMsg = err?.response?.data?.message || err?.message || 'Failed to cancel';
      showToast(errorMsg, 'error');
      console.error('Cancel error', err);
    }finally{ setSubmitting(false); }
  }

  return (
    <div className="grid" style={{gap:12}}>
      <Card>
        <h3>GUC Loyalty Program</h3>
        {loading && <div className="small muted">Loading...</div>}

        {loyalty ? (
          <div style={{display:'flex',flexDirection:'column',gap:8}}>
            <div><strong>Status:</strong> {loyalty.active ? 'Active' : 'Inactive'}</div>
            <div><strong>Discount:</strong> {loyalty.discountRate}%</div>
            {loyalty.promoCode && <div><strong>Promo code:</strong> {loyalty.promoCode}</div>}
            {loyalty.termsText && (
              <div>
                <strong>Terms:</strong>
                <div className="small muted" style={{whiteSpace:'pre-wrap',marginTop:6}}>{loyalty.termsText}</div>
              </div>
            )}
            <div className="small muted">Applied at: {new Date(loyalty.createdAt).toLocaleString()}</div>
            <div style={{marginTop:8}}>
              <Button variant="ghost" onClick={handleCancel} disabled={submitting}>Cancel participation</Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleApply} style={{display:'flex',flexDirection:'column',gap:8}}>
            <div className="small muted">Apply to participate in the GUC loyalty program to offer a discount to students.</div>
            <Input type="number" label="Discount rate (%)" value={discountRate} onChange={e=>setDiscountRate(e.target.value)} min={0} max={100} />
            <Input label="Promo code (optional)" value={promoCode} onChange={e=>setPromoCode(e.target.value)} />
            <div style={{display:'flex',flexDirection:'column',gap:6}}>
              <label htmlFor="termsText">Your Terms & Conditions (visible to students)</label>
              <textarea id="termsText" value={termsText} onChange={e=>setTermsText(e.target.value)} rows={5} className="form-input" style={{resize:'vertical'}} />
            </div>
            <div style={{display:'flex',gap:8}}>
              <Button variant="primary" type="submit" disabled={submitting}>Apply</Button>
              <Button variant="ghost" type="button" onClick={()=>{ setDiscountRate(10); setPromoCode(''); setTermsText('Only on weekends'); }}>Reset</Button>
            </div>
          </form>
        )}

        
      </Card>
    </div>
  );
}
