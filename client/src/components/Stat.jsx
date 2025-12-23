export default function Stat({label,value,emoji}){
  return (
    <div className="card" style={{display:'grid',gap:8}}>
      <div className="small">{label}</div>
      <div style={{fontSize:28,fontWeight:800}}>{emoji} {value}</div>
    </div>
  );
}
