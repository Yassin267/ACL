import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle(){
  const [theme, setTheme] = useState(() => {
    try{ return localStorage.getItem('cc3-theme') || 'dark' }catch(e){return 'dark'}
  });

  useEffect(()=>{
    const target = document.documentElement || document.body;
    if(theme === 'light'){
      target.setAttribute('data-theme','light');
    }else{
      target.removeAttribute('data-theme');
    }
    try{ localStorage.setItem('cc3-theme', theme); }catch(e){}
  },[theme]);

  return (
    <button aria-label="Toggle color theme" title="Toggle light / dark" onClick={()=>setTheme(t=> t==='light' ? 'dark' : 'light')} className="btn btn-ghost" style={{padding:'6px 10px',height:36}}>
      {theme==='light' ? <Moon size={16}/> : <Sun size={16}/>}
    </button>
  );
}
