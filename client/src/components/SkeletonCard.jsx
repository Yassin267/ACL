import React from 'react';

export default function SkeletonCard({lines=3, title=true, style}){
  return (
    <div className="card" style={style} aria-hidden>
      {title && <div className="skeleton" style={{height:18,width:'40%',borderRadius:6}}/>}
      <div style={{height:8}}/>
      {Array.from({length:lines}).map((_,i)=> (
        <div key={i} className="skeleton-line" style={{width: `${90 - i*15}%`}} />
      ))}
    </div>
  );
}
