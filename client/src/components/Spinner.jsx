import React from 'react';

export default function Spinner({ size = 16, color = '#fff' }){
  const style = {
    width: size,
    height: size,
    borderRadius: '50%',
    border: `${Math.max(2, Math.round(size/8))}px solid rgba(255,255,255,0.12)`,
    borderTopColor: color,
    animation: 'cc-spin 1s linear infinite',
    display: 'inline-block',
    verticalAlign: 'middle'
  };
  return <span style={style} aria-hidden="true" />;
}

