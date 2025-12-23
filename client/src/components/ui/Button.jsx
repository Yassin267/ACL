import React from 'react';

export default function Button({ as: Component = 'button', variant = 'primary', className = '', children, ...props }){
  const variantClass = variant === 'primary' ? 'btn-primary' : variant === 'secondary' ? 'btn-secondary' : 'btn-ghost';
  const combined = `btn ${variantClass} ${className}`.trim();
  return (
    <Component className={combined} {...props}>
      {children}
    </Component>
  );
}
