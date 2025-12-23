import { useEffect, useState } from "react";
import { useLocation } from 'react-router-dom';
import * as eo from "../../api/eo.js";
import * as api from '../../api/events.js';
import { Roles } from '../../utils/role.js';
import DateTimeInput from '../../components/DateTimeInput.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export default function CreateEvent(){
  const location = useLocation();
  const qs = new URLSearchParams(location.search);
  const editId = qs.get('edit') || null;
  const { showToast } = useToast();

  const [type,setType]=useState('trip');
  const [loading,setLoading]=useState(false);
  const [form,setForm] = useState({ title:'', startAt:'', endAt:'', location:'', description:'', capacity:'', registrationDeadline:'', price:'', fullAgenda:'', website:'', requiredBudget:'', fundingSource:'', extraResources:'' });
  const [visibleToRoles, setVisibleToRoles] = useState([]);
  const [registerableRoles, setRegisterableRoles] = useState([]);

  useEffect(()=>{
    if(!editId) return;
    setLoading(true);
    api.byId(editId).then(d=>{
      setType(d.type||'trip');
      const conv = dt=>{ if(!dt) return ''; const d=new Date(dt); const off=d.getTimezoneOffset(); const local=new Date(d.getTime()-off*60000); return local.toISOString().slice(0,16); };
      setForm({
        title: d.title||'',
        startAt: conv(d.startAt),
        endAt: conv(d.endAt),
        location: d.location||'',
        description: d.description||'',
        capacity: d.capacity||'',
        registrationDeadline: conv(d.registrationDeadline),
        price: d.price || d.requiredBudget || '',
        fullAgenda: d.fullAgenda||'',
        website: d.website||'',
        requiredBudget: d.requiredBudget||'',
        fundingSource: d.fundingSource||'',
        extraResources: d.extraResources||''
      });
      setVisibleToRoles(Array.isArray(d.visibleToRoles) ? d.visibleToRoles : []);
      setRegisterableRoles(Array.isArray(d.registerableRoles) ? d.registerableRoles : []);
    }).catch(err=>{ showToast('Failed to load event', 'error'); console.error(err); }).finally(()=>setLoading(false));
  },[editId]);

  async function submit(e){
    e.preventDefault();
    const body = {
      title: form.title,
      startAt: form.startAt ? new Date(form.startAt).toISOString() : undefined,
      endAt: form.endAt ? new Date(form.endAt).toISOString() : undefined,
      location: form.location,
      description: form.description,
      type,
    };
    if(type === 'trip'){
      if(form.capacity) body.capacity = Number(form.capacity);
      if(form.registrationDeadline) body.registrationDeadline = new Date(form.registrationDeadline).toISOString();
      if(form.price) body.price = Number(form.price);
    }
    if(type === 'bazaar'){
      if(form.registrationDeadline) body.registrationDeadline = new Date(form.registrationDeadline).toISOString();
    }
    if(type === 'conference'){
      if(form.fullAgenda) body.fullAgenda = form.fullAgenda;
      if(form.website) body.website = form.website;
      if(form.requiredBudget) body.requiredBudget = Number(form.requiredBudget);
      if(form.fundingSource) body.fundingSource = form.fundingSource;
      if(form.extraResources) body.extraResources = form.extraResources;
    }

    try{
      if(editId){
        body.visibleToRoles = visibleToRoles.length ? visibleToRoles : undefined;
        body.registerableRoles = registerableRoles.length ? registerableRoles : undefined;
        await eo.editEvent(editId, body);
        showToast('✅ Event saved', 'success');
      } else {
        body.visibleToRoles = visibleToRoles.length ? visibleToRoles : undefined;
        body.registerableRoles = registerableRoles.length ? registerableRoles : undefined;
        await eo.createEvent(body);
        showToast('✅ Event created successfully', 'success');
        setForm({ title:'', startAt:'', endAt:'', location:'', description:'', capacity:'', registrationDeadline:'', price:'', fullAgenda:'', website:'', requiredBudget:'', fundingSource:'', extraResources:'' });
        setVisibleToRoles([]);
        setRegisterableRoles([]);
      }
    }catch(err){ 
      const errorMsg = err?.response?.data?.message || err?.message || 'Failed';
      showToast(errorMsg, 'error');
      console.error('[CreateEvent] Error:', err);
    }
  }

  if(loading) return <div className="card small">Loading…</div>;

  return (
    <form className="grid" style={{gap:16}} onSubmit={submit}>
      
      {/* Header & Type */}
      <div className="card">
        <h3 style={{marginBottom:16}}>{editId ? 'Edit event 🛠️' : 'Create event 🛠️'}</h3>
        <label>Type</label>
        <select value={type} onChange={e=>setType(e.target.value)} style={{marginBottom:16}}>
          <option>trip</option>
          <option>bazaar</option>
          <option>conference</option>
        </select>
      </div>

      {/* Basic Info Section */}
      <div className="card">
        <h4 style={{marginBottom:16,fontSize:'14px',fontWeight:600,color:'var(--ink)',textTransform:'uppercase',letterSpacing:'0.5px'}}>Basic Information</h4>
        <label>Title</label>
        <input name="title" value={form.title} onChange={e=>setForm({...form, title:e.target.value})} placeholder="Event title" style={{marginBottom:12}}/>
        
        <label>Location</label>
        <input name="location" value={form.location} onChange={e=>setForm({...form, location:e.target.value})} placeholder="Main Hall" style={{marginBottom:12}}/>

        <label>Description</label>
        <textarea name="description" rows={3} value={form.description} onChange={e=>setForm({...form, description:e.target.value})} style={{marginBottom:16}}></textarea>
      </div>

      {/* Date & Time Section */}
      <div className="card">
        <h4 style={{marginBottom:16,fontSize:'14px',fontWeight:600,color:'var(--ink)',textTransform:'uppercase',letterSpacing:'0.5px'}}>Date & Time</h4>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:16}}>
          <div>
            <DateTimeInput 
              label="Start Date & Time" 
              value={form.startAt} 
              onChange={v=>setForm({...form, startAt:v})} 
              mode="datetime"
            />
          </div>
          <div>
            <DateTimeInput 
              label="End Date & Time" 
              value={form.endAt} 
              onChange={v=>setForm({...form, endAt:v})} 
              mode="datetime"
            />
          </div>
        </div>
      </div>

      {/* Type-Specific Sections */}
      {type==='trip' && (
        <div className="card">
          <h4 style={{marginBottom:16,fontSize:'14px',fontWeight:600,color:'var(--ink)',textTransform:'uppercase',letterSpacing:'0.5px'}}>Trip Details</h4>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
            <div>
              <label>Capacity</label>
              <input type="number" name="capacity" value={form.capacity} onChange={e=>setForm({...form, capacity:e.target.value})} />
            </div>
            <div>
              <label>Price</label>
              <input type="number" name="price" step="0.01" value={form.price} onChange={e=>setForm({...form, price:e.target.value})} />
            </div>
          </div>
          <div style={{marginTop:12}}>
            <DateTimeInput 
              label="Registration Deadline" 
              value={form.registrationDeadline} 
              onChange={v=>setForm({...form, registrationDeadline:v})} 
              mode="datetime"
            />
          </div>
        </div>
      )}

      {type==='bazaar' && (
        <div className="card">
          <h4 style={{marginBottom:16,fontSize:'14px',fontWeight:600,color:'var(--ink)',textTransform:'uppercase',letterSpacing:'0.5px'}}>Bazaar Details</h4>
          <DateTimeInput 
            label="Registration Deadline (for vendors)" 
            value={form.registrationDeadline} 
            onChange={v=>setForm({...form, registrationDeadline:v})} 
            mode="datetime"
          />
        </div>
      )}

      {type==='conference' && (
        <div className="card">
          <h4 style={{marginBottom:16,fontSize:'14px',fontWeight:600,color:'var(--ink)',textTransform:'uppercase',letterSpacing:'0.5px'}}>Conference Details</h4>
          <label>Full Agenda</label>
          <textarea name="fullAgenda" rows={4} value={form.fullAgenda} onChange={e=>setForm({...form, fullAgenda:e.target.value})} style={{marginBottom:12}}></textarea>
          
          <label>Website</label>
          <input name="website" value={form.website} onChange={e=>setForm({...form, website:e.target.value})} placeholder="https://..." style={{marginBottom:12}}/>
          
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:12}}>
            <div>
              <label>Required Budget</label>
              <input type="number" name="requiredBudget" value={form.requiredBudget} onChange={e=>setForm({...form, requiredBudget:e.target.value})} />
            </div>
            <div>
              <label>Funding Source</label>
              <input name="fundingSource" value={form.fundingSource} onChange={e=>setForm({...form, fundingSource:e.target.value})} placeholder="external/GUC"/>
            </div>
          </div>

          <label>Extra Resources</label>
          <input name="extraResources" value={form.extraResources} onChange={e=>setForm({...form, extraResources:e.target.value})} placeholder="Equipment…"/>
        </div>
      )}

      {/* Permissions Section */}
      <div className="card">
        <h4 style={{marginBottom:16,fontSize:'14px',fontWeight:600,color:'var(--ink)',textTransform:'uppercase',letterSpacing:'0.5px'}}>Visibility & Permissions</h4>
        
        <div style={{marginBottom:20}}>
          <label style={{display:'block',marginBottom:10}}>Visible to Roles</label>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(140px, 1fr))',gap:10}}>
            {Object.keys(Roles).map(k=>{
              const r = Roles[k];
              const checked = visibleToRoles.includes(r);
              return (
                <label key={r} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 10px',backgroundColor:'var(--panel)',borderRadius:'6px',cursor:'pointer',transition:'all 0.2s'}}>
                  <input type="checkbox" checked={checked} onChange={e=>{
                    if(e.target.checked) setVisibleToRoles(prev=> prev.includes(r) ? prev : [...prev,r]);
                    else {
                      setVisibleToRoles(prev=>prev.filter(x=>x!==r));
                      setRegisterableRoles(prev=>prev.filter(x=>x!==r));
                    }
                  }} style={{cursor:'pointer'}}/>
                  <span style={{textTransform:'capitalize',fontSize:'13px',flex:1}}>{r.replace('_',' ')}</span>
                </label>
              );
            })}
          </div>
          <div style={{color:'var(--muted)',fontSize:'12px',marginTop:10}}>
            <small>Selected roles will be the only ones who can see this event. Leave empty to keep the event public.</small>
          </div>
        </div>

        <div>
          <label style={{display:'block',marginBottom:10}}>Can Register</label>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit, minmax(140px, 1fr))',gap:10}}>
            {Object.keys(Roles).map(k=>{
              const r = Roles[k];
              const checked = registerableRoles.includes(r);
              return (
                <label key={r + '_reg'} style={{display:'flex',alignItems:'center',gap:8,padding:'8px 10px',backgroundColor:'var(--panel)',borderRadius:'6px',cursor:'pointer',transition:'all 0.2s'}}>
                  <input type="checkbox" checked={checked} onChange={e=>{
                    if(e.target.checked){
                      setRegisterableRoles(prev=> prev.includes(r) ? prev : [...prev,r]);
                      setVisibleToRoles(prev=> prev.includes(r) ? prev : [...prev,r]);
                    } else {
                      setRegisterableRoles(prev=>prev.filter(x=>x!==r));
                    }
                  }} style={{cursor:'pointer'}}/>
                  <span style={{textTransform:'capitalize',fontSize:'13px',flex:1}}>{r.replace('_',' ')}</span>
                </label>
              );
            })}
          </div>
          <div style={{color:'var(--muted)',fontSize:'12px',marginTop:10}}>
            <small>Selected roles may register for this event. Registerable roles are automatically added to visibility.</small>
          </div>
        </div>
      </div>

      {/* Submit Button */}
      <div className="card" style={{display:'flex',gap:10,padding:'16px'}}>
        <button style={{flex:1}}>{editId ? 'Save' : 'Create'}</button>
      </div>
    </form>
  );
}
