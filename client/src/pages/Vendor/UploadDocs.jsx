import { useEffect, useState } from 'react';
import * as vendorApi from '../../api/vendor.js';
import * as meApi from '../../api/me.js';

export default function UploadDocs(){
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState({}); // requestId -> { uploading: bool, msg }

  useEffect(()=>{ load(); },[]);

  async function load(){
    setLoading(true);
    try{
      const res = await meApi.vendorMyReqs();
      // `myVendorRequests` returns an object: { accepted, pendingOrRejected }
      if (Array.isArray(res)) {
        setRequests(res);
      } else {
        const accepted = res.accepted || [];
        const pending = res.pendingOrRejected || [];
        // merge accepted + pending so vendor can upload tax card for any request
        setRequests([...accepted, ...pending]);
      }
    }catch(e){ console.error('Failed to load vendor requests', e); setRequests([]); }
    setLoading(false);
  }

  function setProc(id, val){ setProcessing(s=> ({...s, [id]: {...(s[id]||{}), ...val}})); }

  async function handleUpload(requestId, taxFile, logoFile){
    if(!taxFile) return setProc(requestId, { msg: 'Select a tax card file before uploading' });
    const fd = new FormData();
    fd.append('taxCard', taxFile);
    if (logoFile) fd.append('logo', logoFile);
    setProc(requestId, { uploading:true, msg: 'Uploading...', progress: 0 });
    try{
      await vendorApi.uploadDocuments(requestId, fd, p => setProc(requestId, { uploading:true, progress: p }));
      setProc(requestId, { uploading:false, msg: 'Uploaded successfully', progress: 100 });
      await load();
    }catch(e){
      console.error('Upload failed', e);
      const msg = e?.response?.data?.message || (e?.message || 'Upload failed');
      setProc(requestId, { uploading:false, msg, progress: 0 });
    }
  }

  return (
    <div>
      <h2>Upload tax card</h2>
      <p className="small muted">Upload your tax card to verify your company. Files accepted: JPG/PNG/GIF/PDF (max 5MB).</p>
      {loading ? <div className="card">Loading...</div> : (
        <div style={{display:'grid',gap:12}}>
          {requests.length===0 && <div className="card small muted">You have no vendor requests yet.</div>}
          {requests.map(req => (
            <TaxCardCard key={req._id || req.id || req.requestId} req={req} onUpload={handleUpload} proc={processing[req._id || req.id || req.requestId]} />
          ))}
        </div>
      )}
    </div>
  );
}

function TaxCardCard({ req, onUpload, proc }){
  const id = req._id || req.id || req.requestId;
  const [taxFile, setTaxFile] = useState(null);
    const [logoFile, setLogoFile] = useState(null);

  return (
    <div className="card">
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
        <div>
          <div style={{fontWeight:800}}>{req.bazaar?.title || (req.platform?.name || 'Platform request')}</div>
          <div className="small muted">Request ID: {id}</div>
        </div>
        <div style={{textAlign:'right'}}>
          <div className="small muted">Status: {req.status || 'pending'}</div>
        </div>
      </div>

      <div style={{marginTop:12}}>
        <div className="small muted">Tax card</div>
        <input style={{marginTop:8}} type="file" accept="image/*,application/pdf" onChange={e=>setTaxFile(e.target.files[0])} />
        <div className="small muted" style={{marginTop:8}}>Logo (optional)</div>
        <input style={{marginTop:8}} type="file" accept="image/*" onChange={e=>setLogoFile(e.target.files[0])} />
      </div>

      <div style={{display:'flex',justifyContent:'flex-end',gap:8,marginTop:12}}>
        <button className="btn" onClick={()=> { setTaxFile(null); setLogoFile(null); setProc(id, { msg: '' }); }}>Reset</button>
        <button className="btn btn-primary" onClick={()=>onUpload(id, taxFile, logoFile)} disabled={proc?.uploading}>{proc?.uploading ? 'Uploading...' : 'Upload'}</button>
      </div>

      {proc?.msg && <div className="small muted" style={{marginTop:8}}>{proc.msg}</div>}
    </div>
  );
}

