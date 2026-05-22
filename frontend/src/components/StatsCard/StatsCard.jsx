import './StatsCard.css';

export default function StatsCard({ icon, label, value, trend, trendLabel, variant = 'default' }) {
  return (
    <div className={`stats-card glass-card-solid animate-fadeInUp`}>
      <div className={`stats-icon stats-icon-${variant}`}>{icon}</div>
      <div className="stats-content">
        <span className="stats-value">{value}</span>
        <span className="stats-label">{label}</span>
      </div>
      {trend !== undefined && (
        <div className={`stats-trend ${trend >= 0 ? 'trend-up' : 'trend-down'}`}>
          {trend >= 0 ? '↑' : '↓'} {Math.abs(trend)}%
          {trendLabel && <span className="stats-trend-label">{trendLabel}</span>}
        </div>
      )}
    </div>
  );
}
