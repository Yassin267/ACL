import { useState, useRef } from "react";
import { Link } from 'react-router-dom';
import { useToast } from "../../context/ToastContext.jsx";
import * as api from "../../api/adminjs/admin.js";
import { Roles } from "../../utils/role.js";
import Spinner from "../../components/Spinner.jsx";

export default function CreateUser(){
  const { showToast } = useToast();
  const [role,setRole]=useState(Roles.EVENT_OFFICE);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [firstName,setFirst]=useState('');
  const [lastName,setLast]=useState('');
  const [studentId,setStudentId]=useState('');
  const [staffId,setStaffId]=useState('');
  const [companyName,setCompany]=useState('');
  const [errors,setErrors]=useState({});
  const [submitting,setSubmitting]=useState(false);
  const formRef = useRef(null);

  const isVendor = role === Roles.VENDOR;
  const needsStaffId = [Roles.STAFF, Roles.TA, Roles.PROFESSOR].includes(role);
  const needsName = !isVendor;

  function validate(){
    const e = {};
    if(!email) e.email = 'Email is required';
    else if(!/^\S+@\S+\.\S+$/.test(email)) e.email = 'Enter a valid email';
    if(!password) e.password = 'Password is required';
    else if(password.length < 6) e.password = 'Password must be at least 6 characters';
    if(needsName){ if(!firstName) e.firstName = 'First name required'; if(!lastName) e.lastName = 'Last name required'; }
    setErrors(e);
    if(Object.keys(e).length){
      const first = Object.keys(e)[0];
      setTimeout(()=>{ try{ const el = formRef.current?.querySelector(`[name="${first}"]`); el?.focus(); }catch(_){} },0);
    }
    return Object.keys(e).length === 0;
  }

  async function submit(e){
    e.preventDefault(); 
    const f=new FormData(e.currentTarget);
    if(!validate()) return;
    setSubmitting(true);
    try{
      const body = { role, email, password, firstName, lastName, studentId, staffId, companyName };
      await api.createUser(body);
      showToast('✅ User created', 'success');
      setErrors({});
      // reset fields
      setEmail(''); setPassword(''); setFirst(''); setLast(''); setStudentId(''); setStaffId(''); setCompany('');
      try{ formRef.current?.reset(); }catch(_){ }
    }catch(err){
      const msgText = err?.response?.data?.message || err?.message || 'Failed to create user';
      showToast(msgText, 'error');
    }
    setSubmitting(false);
  }

  return (
    <div style={{maxWidth:720}}>
      <form ref={formRef} className="card" onSubmit={submit} style={{padding:20}}>
        <h3 style={{marginTop:0}}>Create user</h3>

        <div className="form-row">
          <label>Role</label>
          <select name="role" value={role} onChange={e=>setRole(e.target.value)} className="form-input">
            <option value={Roles.ADMIN}>Admin</option>
            <option value={Roles.EVENT_OFFICE}>Events Office</option>
          </select>
        </div>

        <div className="form-row">
          <label>Email</label>
          <input name="email" className="form-input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="user@guc.edu.eg" />
          {errors.email && <div className="input-error">{errors.email}</div>}
        </div>

        <div className="form-row">
          <label>Password</label>
          <input name="password" type="password" className="form-input" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters" />
          {errors.password && <div className="input-error">{errors.password}</div>}
        </div>

        {needsName && (
          <>
            <div className="form-row">
              <label>First name</label>
              <input name="firstName" className="form-input" value={firstName} onChange={e=>setFirst(e.target.value)} placeholder="Aly" />
              {errors.firstName && <div className="input-error">{errors.firstName}</div>}
            </div>
            <div className="form-row">
              <label>Last name</label>
              <input name="lastName" className="form-input" value={lastName} onChange={e=>setLast(e.target.value)} placeholder="Maher" />
              {errors.lastName && <div className="input-error">{errors.lastName}</div>}
            </div>
          </>
        )}
        <div style={{display:'flex',gap:8,marginTop:12}}>
          <button className="btn btn-primary" type="submit" disabled={submitting}>{submitting? <><Spinner size={14}/> Creating...</>: 'Create user'}</button>
          <Link to="/admin/users" className="btn btn-secondary">Back to users</Link>
        </div>

      </form>
    </div>
  );
}
