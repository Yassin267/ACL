import React from 'react';

export default function Card({ children, className = '', style = {}, ...props }){
  return (
    <div className={["card", className].filter(Boolean).join(' ')} style={style} {...props}>
      {children}
    </div>
  );
}
