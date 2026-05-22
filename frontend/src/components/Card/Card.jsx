import React from 'react';
import './Card.css';

const Card = ({ title, icon, children, footer, className = '' }) => {
  return (
    <div className={`gtc-card glass-card-solid animate-fadeInUp ${className}`}>
      {(title || icon) && (
        <div className="gtc-card-header">
          {icon && <span className="gtc-card-icon">{icon}</span>}
          {title && <h3 className="gtc-card-title">{title}</h3>}
        </div>
      )}
      <div className="gtc-card-body">
        {children}
      </div>
      {footer && (
        <div className="gtc-card-footer">
          {footer}
        </div>
      )}
    </div>
  );
};

export default Card;
