import { useRef, useEffect, useState } from 'react';
import './Chart.css';

/**
 * Lightweight bar/line chart using Canvas API.
 * No external dependencies.
 */
export default function Chart({ data = [], xKey = 'label', yKey = 'value', type = 'bar', height = 260, title }) {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [tooltip, setTooltip] = useState(null);

  useEffect(() => {
    if (!canvasRef.current || data.length === 0) return;

    const canvas = canvasRef.current;
    const container = containerRef.current;
    const dpr = window.devicePixelRatio || 1;

    // Responsive width
    const rect = container.getBoundingClientRect();
    const W = rect.width;
    const H = height;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;

    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // Chart area
    const pad = { top: 20, right: 20, bottom: 40, left: 50 };
    const chartW = W - pad.left - pad.right;
    const chartH = H - pad.top - pad.bottom;

    // Clear
    ctx.clearRect(0, 0, W, H);

    // Data bounds
    const values = data.map((d) => Number(d[yKey]) || 0);
    const maxVal = Math.max(...values, 1);
    const minVal = 0;

    // Grid lines
    const gridLines = 5;
    ctx.strokeStyle = 'rgba(0, 44, 73, 0.06)';
    ctx.lineWidth = 1;
    ctx.font = '11px "Helvetica Neue", sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'right';

    for (let i = 0; i <= gridLines; i++) {
      const y = pad.top + (chartH / gridLines) * i;
      const val = Math.round(maxVal - (maxVal / gridLines) * i);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(W - pad.right, y);
      ctx.stroke();
      ctx.fillText(val.toString(), pad.left - 8, y + 4);
    }

    // Bars or line
    const barWidth = Math.max(4, (chartW / data.length) * 0.6);
    const gap = chartW / data.length;

    if (type === 'bar') {
      data.forEach((d, i) => {
        const val = Number(d[yKey]) || 0;
        const barH = (val / maxVal) * chartH;
        const x = pad.left + gap * i + (gap - barWidth) / 2;
        const y = pad.top + chartH - barH;

        // Bar gradient
        const grad = ctx.createLinearGradient(x, y, x, pad.top + chartH);
        grad.addColorStop(0, 'rgba(0, 44, 73, 0.8)');
        grad.addColorStop(1, 'rgba(0, 44, 73, 0.3)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, [4, 4, 0, 0]);
        ctx.fill();
      });
    } else {
      // Line chart
      ctx.beginPath();
      ctx.strokeStyle = '#002c49';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';

      const points = data.map((d, i) => {
        const val = Number(d[yKey]) || 0;
        return {
          x: pad.left + gap * i + gap / 2,
          y: pad.top + chartH - (val / maxVal) * chartH,
        };
      });

      points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      // Fill area under line
      const areaGrad = ctx.createLinearGradient(0, pad.top, 0, pad.top + chartH);
      areaGrad.addColorStop(0, 'rgba(0, 44, 73, 0.15)');
      areaGrad.addColorStop(1, 'rgba(0, 44, 73, 0.01)');
      ctx.lineTo(points[points.length - 1].x, pad.top + chartH);
      ctx.lineTo(points[0].x, pad.top + chartH);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      // Dots
      points.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#002c49';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
      });
    }

    // X-axis labels
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.font = '10px "Helvetica Neue", sans-serif';
    data.forEach((d, i) => {
      const x = pad.left + gap * i + gap / 2;
      const label = String(d[xKey] || '');
      // Show every Nth label to avoid overlap
      const showEvery = Math.max(1, Math.ceil(data.length / 10));
      if (i % showEvery === 0) {
        ctx.fillText(label.length > 5 ? label.slice(5) : label, x, H - pad.bottom + 16);
      }
    });

    // Mouse interaction for tooltip
    const handleMouse = (e) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const idx = Math.floor((mx - pad.left) / gap);
      if (idx >= 0 && idx < data.length) {
        setTooltip({
          x: e.clientX - containerRef.current.getBoundingClientRect().left,
          y: e.clientY - containerRef.current.getBoundingClientRect().top - 40,
          label: data[idx][xKey],
          value: data[idx][yKey],
        });
      } else {
        setTooltip(null);
      }
    };

    canvas.addEventListener('mousemove', handleMouse);
    canvas.addEventListener('mouseleave', () => setTooltip(null));

    return () => {
      canvas.removeEventListener('mousemove', handleMouse);
      canvas.removeEventListener('mouseleave', () => setTooltip(null));
    };
  }, [data, xKey, yKey, type, height]);

  return (
    <div className="chart-container" ref={containerRef}>
      {title && <h4 className="chart-title">{title}</h4>}
      {data.length === 0 ? (
        <div className="chart-empty" style={{ height }}>
          <span>Sem dados para exibir</span>
        </div>
      ) : (
        <canvas ref={canvasRef} className="chart-canvas" />
      )}
      {tooltip && (
        <div className="chart-tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
          <span className="chart-tooltip-label">{tooltip.label}</span>
          <span className="chart-tooltip-value">{tooltip.value}</span>
        </div>
      )}
    </div>
  );
}
