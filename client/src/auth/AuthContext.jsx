import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import * as api from "../api/auth.js";
import { profile } from "../api/me.js";

const Ctx = createContext();
export function AuthProvider({ children }){
  const [token,setToken] = useState(sessionStorage.getItem('cc3_token') || '');
  const [user,setUser] = useState(null);
  const [loading, setLoading] = useState(true); // Add loading state

  useEffect(()=>{ // decode token payload (no external lib)
    if(!token){ 
      setUser(null); 
      setLoading(false); // No token, done loading
      return; 
    }
    try{
      const [,p] = token.split('.');
      const payload = JSON.parse(atob(p.replace(/-/g,'+').replace(/_/g,'/')));
      // set a minimal user from token first so UI can render quickly
      setUser({ id:payload.id, role:payload.role, email:payload.email, firstName:payload.firstName, lastName:payload.lastName });
      sessionStorage.setItem('cc3_token', token);
      setLoading(false); // User decoded, allow redirect/render
      // then fetch profile in background to enrich user (walletBalance, transactions, etc.)
      (async ()=>{
        try{
          // Force a fresh profile fetch to avoid 304 responses returning no data
          const res = await profile(true);
          if(res && res.user) setUser(res.user);
        }catch(e){
          // ignore profile fetch errors but keep token-derived user
          console.warn('Failed to fetch profile in AuthProvider', e?.message||e);
        }
      })();
    }catch{ 
      setUser(null); 
      sessionStorage.removeItem('cc3_token'); 
      setLoading(false); // Error decoding, done loading
    }
  },[token]);

  const value = useMemo(()=>({
    token, user, loading,
    login: async (email,password)=>{
      const r = await api.login({email,password});
      // Clear stored paths on login to prevent redirect issues with role-based access
      localStorage.removeItem('lastVisitedPath');
      localStorage.removeItem('lastVisitedPathByUser');
      setToken(r.token); 
      return r;
    },
    logout: ()=>{
      setToken('');
      sessionStorage.removeItem('cc3_token');
      localStorage.removeItem('lastVisitedPath');
      localStorage.removeItem('lastVisitedPathByUser');
      // Give state updates time to process, then redirect
      setTimeout(()=>{ window.location.href='/login'; }, 50);
    }
  }),[token,user,loading]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useAuth = ()=> useContext(Ctx);
