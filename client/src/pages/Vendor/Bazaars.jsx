import { useEffect, useState } from "react";
import * as api from "../../api/vendor.js";
import { useToast } from "../../context/ToastContext.jsx";
import dayjs from "dayjs";

export default function Bazaars(){
  const { showToast } = useToast();
  const [openOnly,setOpenOnly]=useState(true);
  const [items,setItems]=useState([]);
  const [showIdInputs, setShowIdInputs] = useState(Array.from({length:5}).map(()=>false));
  const load=()=> api.bazaars(openOnly).then(r=>setItems(r.bazaars||[])).catch(()=>setItems([]));
  useEffect(()=>{ load(); },[openOnly]);

  async function apply(e, id){ 
    e.preventDefault(); 
    const formEl = e.currentTarget;
    const f=new FormData(formEl);
    const payload=Object.fromEntries(f.entries());
    payload.bazaarEvent=id;
    // validate: if checkbox 'Require ID' is checked for an attendee, ensure a file is provided
    for(let i=0;i<5;i++){
      if(showIdInputs[i]){
        const fileInput = formEl.querySelector(`[name=id${i}]`);
        if(!fileInput || !fileInput.files || !fileInput.files[0]){
          showToast(`Please upload ID for attendee ${i+1} or uncheck 'Require ID'`, 'error');
          return;
        }
      }
    }

    // include requireID flag for attendees from the checkbox state
    payload.people = Array.from({length:5}).map((_,i)=>({ name:f.get(`n${i}`), email:f.get(`e${i}`), requireID: !!showIdInputs[i] }))
      .filter(p=>p.name&&p.email);

    showToast('Submitting application...', 'info');
    try{
      const resp = await api.createBazaarReq(payload);
      // server returns created vendorRequest
      const requestId = resp?._id || resp?.id || resp?.requestId || resp;
      // upload per-person ID files if provided
      const fd = new FormData();
      let hasFiles = false;
      for(let i=0;i<5;i++){
        const fileInput = formEl.querySelector(`[name=id${i}]`);
        if(fileInput && fileInput.files && fileInput.files[0]){
          fd.append(`personId_${i}`, fileInput.files[0]);
          hasFiles = true;
        }
      }
      if(hasFiles && requestId){
        showToast('Uploading ID documents...', 'info');
        await api.uploadDocuments(requestId, fd, p=> showToast(`Uploading documents: ${p}%`, 'info'));
      }
      showToast('✅ Applied', 'success');
      load();
    }
    catch(err){ showToast(err?.response?.data?.message||'Failed', 'error'); }
  }

  return (
    <div className="grid" style={{gap:12}}>
      <div className="card">
        <label><input type="checkbox" checked={openOnly} onChange={e=>setOpenOnly(e.target.checked)}/> Show only open (registration deadline in future)</label>
      </div>
      {items.map(e=><div key={e.id} className="card">
        <h3>🛍️ {e.title}</h3>
        <div className="small">{dayjs(e.startAt).format('YYYY-MM-DD')} → {dayjs(e.endAt).format('YYYY-MM-DD')}</div>
        <div>{e.description}</div>
        <div className="small">Deadline: {e.registrationDeadline? dayjs(e.registrationDeadline).format('YYYY-MM-DD'): '—'}</div>
        {(!e.myRequest || e.myRequest.status==='none') && (
          <form onSubmit={(ev)=>apply(ev,e.id)} className="row cols-2" style={{marginTop:8}}>
            <div>
              <label>Booth size</label>
              <select name="boothSize"><option value="2x2">2×2</option><option value="4x4">4×4</option></select>
            </div>
            <div className="small">Attendees (min 1, max 5)</div>
            {Array.from({length:5}).map((_,i)=>(
              <div key={i} className="row cols-2" style={{alignItems:'center'}}>
                <div style={{display:'flex',flexDirection:'column',gap:6}}>
                  <input name={`n${i}`} placeholder={`Name ${i+1}`}/>
                  <input name={`e${i}`} placeholder={`email${i+1}@brand.com`} />
                </div>
                <div style={{display:'flex',flexDirection:'column',gap:6,alignItems:'flex-start'}}>
                  <label style={{display:'flex',alignItems:'center',gap:8}} className="small muted">
                    <input type="checkbox" checked={showIdInputs[i]} onChange={(e)=> setShowIdInputs(s=> { const copy=[...s]; copy[i]=e.target.checked; return copy; })} />
                    Require ID
                  </label>
                  {showIdInputs[i] ? (
                    <input type="file" name={`id${i}`} accept="image/*,application/pdf" />
                  ) : (
                    <div className="small muted">ID upload hidden</div>
                  )}
                </div>
              </div>
            ))}
            <button>Apply</button>
          </form>
        )}
        {e.myRequest && e.myRequest.status!=='none' &&
          <div className="toast">You already applied — status: <b>{e.myRequest.status}</b></div>}
      </div>)}
    </div>
  );
}
