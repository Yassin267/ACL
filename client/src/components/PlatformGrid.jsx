import { useEffect, useMemo, useState } from "react";
import * as vendor from "../api/vendor.js";
import dayjs from "dayjs";

const rows=6, cols=12;

export default function PlatformGrid({ startAt, durationWeeks=1, boothSize='2x2', onPick }){
  const [occ,setOcc]=useState({});
  const from = startAt ? dayjs(startAt).format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD');
  const to   = startAt ? dayjs(startAt).add(durationWeeks,'week').format('YYYY-MM-DD') : dayjs().add(durationWeeks,'week').format('YYYY-MM-DD');

  useEffect(()=>{
    vendor.occupancy(from,to).then(setOcc).catch(()=>setOcc({}));
  },[from,to]);

  const taken = useMemo(()=>{
    const set=new Set(Object.keys(occ||{}));
    // helper to mark a block (2x2 or 4x4) starting at (r,c)
    function block(r,c,size){ for(let i=0;i<size;i++) for(let j=0;j<size;j++) set.add(`r${r+i}c${c+j}`); }
    return set;
  },[occ]);

  const [sel,setSel]=useState(null); // top-left anchor
  const size = boothSize==='4x4'?4:2;

  function ok(r,c){
    if(r+size-1>rows || c+size-1>cols) return false;
    for(let i=0;i<size;i++) for(let j=0;j<size;j++){
      if(taken.has(`r${r+i}c${c+j}`)) return false;
    }
    return true;
  }

  function pick(r,c){
    if(!ok(r,c)) return;
    setSel({r,c});
    const cells=[]; for(let i=0;i<size;i++) for(let j=0;j<size;j++) cells.push(`r${r+i}c${c+j}`);
    onPick?.(cells);
  }

  return (
    <div className="card">
      <div className="small">Pick the <b>top-left</b> cell of your {size}×{size} booth. Center is blocked. Taken cells reflect overlapping platform events for the selected window.</div>
      <div className="grid" style={{gridTemplateColumns:`repeat(${cols}, 28px)`, gap:4, marginTop:10}}>
        {Array.from({length:rows}).map((_,ri)=>(
          Array.from({length:cols}).map((_,ci)=>{
            const r=ri+1,c=ci+1,id=`r${r}c${c}`;
            const isTaken=taken.has(id);
            const isSel = sel && r>=sel.r && r<sel.r+size && c>=sel.c && c<sel.c+size;
            return (
              <div key={id}
                   onClick={()=>pick(r,c)}
                   title={id}
                   style={{
                     width:28,height:28,borderRadius:6,
                     background: isSel ? '#3b82f6' : isTaken ? '#ef4444' : '#223056',
                     border: '1px solid #31406c', cursor: isTaken?'not-allowed':'pointer', transition:'all 0.2s ease'
                   }}/>
            );
          })
        ))}
      </div>
      <div className="small" style={{marginTop:8}}>
        Legend: <span className="badge ok">free</span> <span className="badge bad">blocked/taken</span> <span className="badge warn">selected</span>
      </div>
    </div>
  );
}
