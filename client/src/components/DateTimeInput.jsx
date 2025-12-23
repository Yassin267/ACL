export default function DateTimeInput({label,value,onChange,mode="datetime"}) {
  const fmt = v=>v||'';
  return (
    <div>
      <label>{label}</label>
      {mode!=="time" && <input type={mode==="date"?"date":"datetime-local"} value={fmt(value)} onChange={e=>onChange(e.target.value)}/>}
      {mode==="time" && <input type="time" value={fmt(value)} onChange={e=>onChange(e.target.value)}/>}
      <div className="small">e.g. 2025-05-20 / 14:30</div>
    </div>
  );
}
