import { useState, useRef, useEffect } from 'react';
import './Select.css';
import '../Input/Input.css';

export default function Select({ 
  label, 
  options = [], 
  error, 
  id, 
  placeholder = 'Selecione...', 
  className = '', 
  value,
  onChange,
  onFocus,
  onBlur,
  disabled,
  ...props 
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [focused, setFocused] = useState(false);
  const containerRef = useRef(null);

  const hasValue = value !== undefined && value !== '';
  const isActive = focused || hasValue || isOpen;

  // Handle click outside to close
  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
        setFocused(false);
        if (isOpen) {
          onBlur?.(event);
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, onBlur]);

  const handleSelect = (optionValue) => {
    if (onChange) {
      onChange({ target: { value: optionValue } });
    }
    setIsOpen(false);
  };

  const selectedOption = options.find(opt => String(opt.value) === String(value));

  return (
    <div className={`input-group ${error ? 'input-error' : ''} ${className}`} ref={containerRef}>
      <div className="input-wrapper" onClick={() => !disabled && setIsOpen(!isOpen)}>
        <div
          id={id}
          className={`input-field select-field glass-input ${isActive ? 'input-active' : ''} ${disabled ? 'select-disabled' : ''}`}
          tabIndex={disabled ? -1 : 0}
          onFocus={(e) => { if (!disabled) { setFocused(true); onFocus?.(e); } }}
          {...props}
        >
          {selectedOption ? selectedOption.label : (hasValue ? value : <span style={{ opacity: 0.6 }}>{placeholder}</span>)}
        </div>
        
        {label && (
          <label htmlFor={id} className={`input-label ${isActive ? 'input-label-float' : ''}`}>
            {label}
          </label>
        )}
        <div className={`input-highlight ${isOpen ? 'highlight-active' : ''}`} />
        
        <div className={`select-chevron ${isOpen ? 'open' : ''}`}>
           <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="var(--color-text-secondary)" viewBox="0 0 16 16"><path d="M8 11L3 6h10l-5 5z"/></svg>
        </div>

        {isOpen && !disabled && (
          <div className="select-dropdown glass-dropdown">
            <div className="select-options-list">
              <div 
                className={`select-option ${!value ? 'selected' : ''}`}
                onClick={(e) => { e.stopPropagation(); handleSelect(''); }}
              >
                {placeholder}
              </div>
              {options.map((opt) => (
                <div 
                  key={opt.value}
                  className={`select-option ${String(value) === String(opt.value) ? 'selected' : ''}`}
                  onClick={(e) => { e.stopPropagation(); handleSelect(opt.value); }}
                >
                  {opt.label}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      {error && <span className="input-error-text">{error}</span>}
    </div>
  );
}
