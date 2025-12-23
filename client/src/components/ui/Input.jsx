import React from 'react';

export default function Input({ label, error, ...props }){
  return (
    <div className="form-row">
      {label && <label>{label}</label>}
      <input className="form-input" {...props} />
      {error && <div className="input-error">{error}</div>}
    </div>
  );
}
