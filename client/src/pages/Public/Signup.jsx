import { useState, useRef } from "react";
import * as api from "../../api/auth.js";
import { useToast } from "../../context/ToastContext.jsx";
import { Roles } from "../../utils/role.js";
import Logo from '../../assets/Logo.png';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { Link, useNavigate } from 'react-router-dom';
import Spinner from '../../components/Spinner.jsx';
import Button from '../../components/ui/Button.jsx';
import { Eye, EyeOff } from 'lucide-react';

export default function Signup(){
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [role,setRole]=useState(Roles.STUDENT);
  const [email,setEmail]=useState(''); const [password,setPassword]=useState('');
  const [firstName,setFirst]=useState(''); const [lastName,setLast]=useState('');
  const [studentId,setStudentId]=useState(''); const [staffId,setStaffId]=useState('');
  const [companyName,setCompany]=useState('');
  const [errors,setErrors]=useState({});
  const formRef = useRef(null);
  const [submitting,setSubmitting]=useState(false);
  const [showPassword,setShowPassword]=useState(false);

  const isVendor = role===Roles.VENDOR;
  const needsStaffId = [Roles.STAFF,Roles.TA,Roles.PROFESSOR].includes(role);
  const needsName   = !isVendor;

  function validate(){
    const e = {};
    if(!email) e.email = 'Email is required';
    else if(!/^\S+@\S+\.\S+$/.test(email)) e.email = 'Enter a valid email';
    if(!password) e.password = 'Password is required';
    else if(password.length < 6) e.password = 'Password must be at least 6 characters';
    if(needsName){ if(!firstName) e.firstName = 'First name required'; if(!lastName) e.lastName = 'Last name required'; }
    if(role===Roles.STUDENT && !studentId) e.studentId = 'Student ID required';
    if(needsStaffId && !staffId) e.staffId = 'Staff ID required';
    if(isVendor && !companyName) e.companyName = 'Company name required';
    setErrors(e);
    if(Object.keys(e).length){
      const first = Object.keys(e)[0];
      setTimeout(()=>{
        try{ const el = formRef.current?.querySelector(`[name="${first}"]`); el?.focus(); }catch(err){}
      },0);
    }
    return Object.keys(e).length === 0;
  }

  async function submit(e){ 
    e.preventDefault(); 
    if(!validate()) return;
    setSubmitting(true);
    try{
      const body = { role, email, password, firstName,lastName, studentId, staffId, companyName };
      await api.signup(body);
      // redirect to login with success message
      navigate('/login', { replace:true });
    }catch(err){ showToast(err?.response?.data?.message || 'Signup failed', 'error'); }
    setSubmitting(false);
  }

  return (
    <div className="page-hero" style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,position:'relative'}}>
      <div style={{position:'absolute',top:16,right:16}}><ThemeToggle/></div>
      <div style={{maxWidth:720,width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:20}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'center'}}>
          <img src={Logo} alt="CampusConnect3" style={{width:140,height:'auto',borderRadius:12,objectFit:'contain'}} />
        </div>

        <form ref={formRef} className="card" onSubmit={submit} style={{width:'100%',padding:24}}>
          <h2 style={{marginTop:0}}>Create your account</h2>

          <div className="form-row">
            <label>Role</label>
            <select value={role} onChange={e=>setRole(e.target.value)} className="form-input">
              <option value={Roles.STUDENT}>Student</option>
              <option value={Roles.STAFF}>Staff</option>
              <option value={Roles.TA}>TA</option>
              <option value={Roles.PROFESSOR}>Professor</option>
              <option value={Roles.VENDOR}>Vendor</option>
            </select>
          </div>

          <div className="form-row">
            <label>Email</label>
            <input name="email" className="form-input" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="student@guc.edu.eg / vendor@any.com"/>
            {errors.email && <div className="input-error">{errors.email}</div>}
          </div>

          <div className="form-row">
            <label>Password</label>
              <div className="input-with-icon">
                <input name="password" className="form-input" autoComplete="new-password" type={showPassword? 'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 6 characters"/>
                <button type="button" className="password-toggle" onClick={()=>setShowPassword(s=>!s)} aria-label="Toggle password">
                  {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </div>
            {errors.password && <div className="input-error">{errors.password}</div>}
          </div>

          {needsName && <>
            <div className="form-row">
              <label>First name</label>
              <input name="firstName" className="form-input" value={firstName} onChange={e=>setFirst(e.target.value)} placeholder="Aly"/>
              {errors.firstName && <div className="input-error">{errors.firstName}</div>}
            </div>
            <div className="form-row">
              <label>Last name</label>
              <input name="lastName" className="form-input" value={lastName} onChange={e=>setLast(e.target.value)} placeholder="Maher"/>
              {errors.lastName && <div className="input-error">{errors.lastName}</div>}
            </div>
          </>}

          {role===Roles.STUDENT && <>
            <div className="form-row">
              <label>Student ID</label>
              <input name="studentId" className="form-input" value={studentId} onChange={e=>setStudentId(e.target.value)} placeholder="e.g. 20180000"/>
              {errors.studentId && <div className="input-error">{errors.studentId}</div>}
            </div>
          </>}

          {needsStaffId && <>
            <div className="form-row">
              <label>Staff ID</label>
              <input name="staffId" className="form-input" value={staffId} onChange={e=>setStaffId(e.target.value)} placeholder="e.g. ST-1023"/>
              {errors.staffId && <div className="input-error">{errors.staffId}</div>}
            </div>
          </>}

          {isVendor && <>
            <div className="form-row">
              <label>Company name</label>
              <input name="companyName" className="form-input" value={companyName} onChange={e=>setCompany(e.target.value)} placeholder="My Great Brand LLC"/>
              {errors.companyName && <div className="input-error">{errors.companyName}</div>}
            </div>
          </>}

          <div style={{display:'flex',gap:8,marginTop:12}}>
            <Button type="submit" variant="primary" disabled={submitting}>{submitting? <><Spinner size={14}/> Creating...</>: 'Create account'}</Button>
            <Button as={Link} to="/login" variant="secondary">Sign in</Button>
          </div>

          <p className="small" style={{marginTop:12}}>Students auto-get a verification email. Vendors are auto-verified.</p>
        </form>
      </div>
    </div>
  );
}
