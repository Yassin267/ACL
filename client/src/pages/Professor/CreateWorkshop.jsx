import { useState, useEffect } from "react";
import { useLocation } from 'react-router-dom';
import { useToast } from "../../context/ToastContext.jsx";
import * as prof from "../../api/prof.js";
import * as eventsApi from '../../api/events.js';

export default function CreateWorkshop(){
  const { showToast } = useToast();
  const location = useLocation();
  const qs = new URLSearchParams(location.search);
  const editEventId = qs.get('event') || null;
  const editRequestId = qs.get('request') || null;

  const [prefill,setPrefill] = useState(null);

  useEffect(()=>{
    // prefer loading an existing WorkshopRequest if provided, otherwise an Event
    if (editRequestId) {
      // fetch the WorkshopRequest via API
      (async ()=>{
        try{
          const r = await prof.getRequest(editRequestId);
          const ev = r || {};
          const conv = dt=>{ if(!dt) return ''; const d=new Date(dt); const off=d.getTimezoneOffset(); const local=new Date(d.getTime()-off*60000); return local.toISOString().slice(0,16); };
          setPrefill({
            title: ev.title || '',
            location: ev.location || 'GUC Cairo',
            startAt: conv(ev.startAt),
            endAt: conv(ev.endAt),
            shortDescription: ev.shortDescription || ev.description || '',
            fullAgenda: ev.fullAgenda || '',
            faculty: ev.faculty || '',
            professors: (ev.professors || []).join(','),
            requiredBudget: ev.requiredBudget || '',
            fundingSource: ev.fundingSource || 'external',
            extraResources: ev.extraResources || '',
            capacity: ev.capacity || 50,
            registrationDeadline: conv(ev.registrationDeadline)
          });
        }catch(e){ console.warn('prefill request failed', e); }
      })();
      return;
    }
    if(!editEventId) return;
    // fetch event and prefill form fields
    eventsApi.byId(editEventId).then(ev=>{
      const conv = dt=>{ if(!dt) return ''; const d=new Date(dt); const off=d.getTimezoneOffset(); const local=new Date(d.getTime()-off*60000); return local.toISOString().slice(0,16); };
      setPrefill({
        title: ev.title || '',
        location: ev.location || 'GUC Cairo',
        startAt: conv(ev.startAt),
        endAt: conv(ev.endAt),
        shortDescription: ev.description || '',
        fullAgenda: ev.fullAgenda || '',
        faculty: ev.faculty || '',
        professors: (ev.professors || []).join(','),
        requiredBudget: ev.requiredBudget || '',
        fundingSource: ev.fundingSource || 'external',
        extraResources: ev.extraResources || '',
        capacity: ev.capacity || 50,
        registrationDeadline: conv(ev.registrationDeadline)
      });
    }).catch(err=>{ console.warn('prefill event failed', err); });
  },[editEventId]);

  async function submit(e){ 
    e.preventDefault(); 
    const f=new FormData(e.currentTarget);
    const b=Object.fromEntries(f.entries());
    b.professors = b.professors ? b.professors.split(',').map(s=>s.trim()) : [];
    try{
      if (editRequestId) {
        await prof.editWR(editRequestId, b);
        showToast('✅ Request updated (now pending)', 'success');
      } else {
        await prof.createWR(b);
        showToast('✅ Request created', 'success');
        e.currentTarget.reset();
      }
    }catch(err){ showToast(err?.response?.data?.message||'Failed', 'error'); }
  }
  return (
    <form className="card" onSubmit={submit}>
      <h3>{editRequestId ? 'Edit request (now pending)' : (editEventId ? 'Edit workshop (create new request)' : 'Create workshop request 🎓')}</h3>
      <label>Title</label><input name="title" placeholder="AI for Everyone" defaultValue={prefill?.title||''}/>
      <label>Location</label><select name="location" defaultValue={prefill?.location||'GUC Cairo'}><option>GUC Cairo</option><option>GUC Berlin</option></select>
      <label>Start</label><input type="datetime-local" name="startAt" defaultValue={prefill?.startAt||''}/>
      <label>End</label><input type="datetime-local" name="endAt" defaultValue={prefill?.endAt||''}/>
      <label>Short description</label><textarea name="shortDescription" rows="3" defaultValue={prefill?.shortDescription||''}/>
      <label>Full agenda</label><textarea name="fullAgenda" rows="5" defaultValue={prefill?.fullAgenda||''}/>
      <label>Faculty</label><input name="faculty" placeholder="MET / IET / ..." defaultValue={prefill?.faculty||''}/>
      <label>Professor(s)</label><input name="professors" placeholder="Comma-separated last names (optional)" defaultValue={prefill?.professors||''}/>
      <label>Required budget</label><input type="number" name="requiredBudget" placeholder="0" defaultValue={prefill?.requiredBudget||''}/>
      <label>Funding source</label><select name="fundingSource" defaultValue={prefill?.fundingSource||'external'}><option>external</option><option>GUC</option></select>
      <label>Extra resources</label><input name="extraResources" placeholder="Projector, lab, …" defaultValue={prefill?.extraResources||''}/>
      <label>Capacity</label><input type="number" name="capacity" min="1" defaultValue={prefill?.capacity||50}/>
      <label>Registration deadline</label><input type="datetime-local" name="registrationDeadline" defaultValue={prefill?.registrationDeadline||''}/>
      <button style={{marginTop:10}}>Submit</button>
    </form>
  );
}
