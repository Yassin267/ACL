import { useEffect, useState } from "react";
export default function SearchBar({on}) {
  const [q,setQ]=useState(new URLSearchParams(location.search).get('q')||'');
  useEffect(()=>{ const t=setTimeout(()=>on?.(q),300); return ()=>clearTimeout(t); },[q]);
  return (
    <div className="card">
      <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search… (title, location, description, professor) 🔎"/>
    </div>
  );
}
