import { useState } from 'react';
import './Input.css';

export default function Input({
  label, type = 'text', error, id, className = '', ...props
}) {
  const [focused, setFocused] = useState(false);
  const hasValue = props.value !== undefined && props.value !== '';
  const isActive = focused || hasValue;

  return (
    <div className={`input-group ${error ? 'input-error' : ''} ${className}`}>
      <div className="input-wrapper">
        <input
          id={id}
          type={type}
          className={`input-field glass-input ${isActive ? 'input-active' : ''}`}
          onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
          placeholder=" "
          {...props}
        />
        {label && (
          <label htmlFor={id} className={`input-label ${isActive ? 'input-label-float' : ''}`}>
            {label}
          </label>
        )}
        <div className="input-highlight" />
      </div>
      {error && <span className="input-error-text">{error}</span>}
    </div>
  );
}
