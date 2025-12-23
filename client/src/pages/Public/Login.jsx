import { useState, useRef } from "react";
import { useAuth } from "../../auth/AuthContext.jsx";
import { useToast } from "../../context/ToastContext.jsx";
import Logo from '../../assets/Logo.png';
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { Link } from 'react-router-dom';
import Spinner from '../../components/Spinner.jsx';
import Button from '../../components/ui/Button.jsx';
import { Eye, EyeOff } from 'lucide-react';

export default function Login(){
  const { login } = useAuth();
  const { showToast } = useToast();
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [errors,setErrors]=useState({});
  const formRef = useRef(null);
  const [submitting,setSubmitting]=useState(false);
  const [showPassword,setShowPassword]=useState(false);

  function validate(){
    const e = {};
    if(!email) e.email = 'Email is required';
    else if(!/^\S+@\S+\.\S+$/.test(email)) e.email = 'Enter a valid email';
    if(!password) e.password = 'Password is required';
    else if(password.length < 6) e.password = 'Password must be at least 6 characters';
    setErrors(e);
    if(Object.keys(e).length){
      // focus first invalid field
      const first = Object.keys(e)[0];
      setTimeout(()=>{
        try{ const el = formRef.current?.querySelector(`[name="${first}"]`); el?.focus(); }catch(err){}
      },0);
    }
    return Object.keys(e).length === 0;
  }

  async function onSubmit(e){
    e.preventDefault();
    if(!validate()) return;
    setSubmitting(true);
    try{
      await login(email,password);
    }catch(err){ showToast(err?.response?.data?.message || 'Login failed', 'error'); }
    setSubmitting(false);
  }

  return (
    <div className="page-hero" style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,position:'relative'}}>
      <div style={{position:'absolute',top:16,right:16}}><ThemeToggle/></div>
      <div style={{maxWidth:720,width:'100%',display:'flex',flexDirection:'column',alignItems:'center',gap:20}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'center'}}>
          <img src={Logo} alt="CampusConnect3" style={{width:140,height:'auto',borderRadius:12,objectFit:'contain'}} />
        </div>

        <form ref={formRef} className="card" onSubmit={onSubmit} style={{width:'100%',padding:24}}>
          <h2 style={{marginTop:0}}>Sign in to CampusConnect3</h2>

          <div className="form-row">
            <label>Email</label>
            <input name="email" className="form-input" autoFocus autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@domain.com" />
            {errors.email && <div className="input-error">{errors.email}</div>}
          </div>

          <div className="form-row">
            <label>Password</label>
              <div className="input-with-icon">
              <input name="password" style={{flex:1}} className="form-input" autoComplete="current-password" type={showPassword? 'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" />
              <button type="button" className="password-toggle" onClick={()=>setShowPassword(s=>!s)} aria-label="Toggle password">
                {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
              </button>
            </div>
            {errors.password && <div className="input-error">{errors.password}</div>}
          </div>

          <div className="form-actions" style={{marginTop:12}}>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? <><Spinner size={14}/> Signing in...</> : 'Sign in'}
            </Button>
            <Button as={Link} to="/signup" variant="secondary">Create account</Button>
          </div>

          <div style={{marginTop:12}} className="small muted">Need help? <Link to="/contact" className="btn-ghost" style={{marginLeft:8}}>Contact support</Link></div>
        </form>
      </div>
    </div>
  );
}
