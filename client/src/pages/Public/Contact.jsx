import { useState, useRef, useEffect } from "react";
import { post } from "../../api/http.js";
import { useToast } from "../../context/ToastContext.jsx";
import ThemeToggle from '../../components/ThemeToggle.jsx';
import { Link, useNavigate } from 'react-router-dom';
import Spinner from '../../components/Spinner.jsx';

export default function Contact(){
  const { showToast } = useToast();
  const [email,setEmail]=useState(''); 
  const [message,setMessage]=useState('');
  const [ok,setOk]=useState('');
  const [errors,setErrors]=useState({});
  const [submitting,setSubmitting]=useState(false);
  const [successAnim,setSuccessAnim]=useState(false);
  const formRef = useRef(null);
  const timers = useRef({});
  const navigate = useNavigate();

  useEffect(()=>{
    return ()=>{
      // clear any pending timers on unmount
      try{ Object.values(timers.current).forEach(id=> clearTimeout(id)); }catch(e){}
    };
  },[]);

  function validate(){
    const e = {};
    if(!email) e.email = 'Email is required';
    else if(!/^\S+@\S+\.\S+$/.test(email)) e.email = 'Enter a valid email';
    if(!message) e.message = 'Please enter your question or message';
    setErrors(e);
    if(Object.keys(e).length){
      const first = Object.keys(e)[0];
      setTimeout(()=>{
        try{ const el = formRef.current?.querySelector(`[name="${first}"]`); el?.focus(); }catch(err){}
      },0);
    }
    return Object.keys(e).length === 0;
  }

  async function send(e){ e.preventDefault();
    if(!validate()) return;
    setSubmitting(true);
    try{
      const r = await post('/public/contact',{email,message});
      const msg = r.delivered? '✅ Sent' : '✅ Submitted (dev preview)';
      showToast(msg, 'success');
      setEmail('');
      setMessage('');
      // redirect to home after success
      timers.current.redirect = setTimeout(()=> navigate('/', { replace: true }), 1200);
    }catch(err){ showToast(err?.response?.data?.message || 'Send failed', 'error'); }
    setSubmitting(false);
  }

  return (
    <div className="page-hero" style={{minHeight:'100vh',display:'flex',alignItems:'center',justifyContent:'center',padding:20,position:'relative'}}>
      <div style={{position:'absolute',top:16,right:16}}><ThemeToggle/></div>
      <form ref={formRef} className="card" onSubmit={send} style={{width:560,maxWidth:'100%'}}>
        <h2>Contact us ✉️</h2>

        <div className="form-row">
          <label>Your email</label>
          <input name="email" className="form-input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
          {errors.email && <div className="input-error">{errors.email}</div>}
        </div>

        <div className="form-row">
          <label>Your question</label>
          <textarea name="message" className="form-input" rows="5" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Ask us anything…"></textarea>
          {errors.message && <div className="input-error">{errors.message}</div>}
        </div>

        <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
          <Link to="/" className="btn btn-secondary" style={{marginTop:10}}>Home</Link>
          <button className="btn btn-primary" style={{marginTop:10}} type="submit" disabled={submitting}>
            {submitting? <><Spinner size={14}/> Sending...</> : 'Send'}
          </button>
        </div>
      </form>
    </div>
  );
}
