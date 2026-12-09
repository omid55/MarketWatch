import { useId, useMemo, useState } from 'react';
import type { MarketRange, PricePoint } from '../types/market';
import { formatPointTimestamp, formatPrice } from '../utils/formatters';

interface InteractivePriceChartProps {
  series: PricePoint[];
  referencePrice: number;
  range: MarketRange;
  positive: boolean;
  showDollar?: boolean;
  height?: number;
}

export function InteractivePriceChart({
  series,
  referencePrice,
  range,
  positive,
  showDollar = true,
  height = 200,
}: InteractivePriceChartProps) {
  const gradientId = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 440;
  const padTop = 14;
  const padBottom = 16;
  const padLeft = 4;
  const padRight = 4;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const stats = useMemo(() => {
    if (!series || series.length < 2) return null;
    const prices = series.map((pt) => pt.p);
    const min = Math.min(...prices, referencePrice);
    const max = Math.max(...prices, referencePrice);
    const span = max - min || 1;
    const toX = (i: number) => padLeft + (i / (series.length - 1)) * innerW;
    const toY = (p: number) => padTop + innerH - ((p - min) / span) * innerH;

    const linePath = series
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(pt.p).toFixed(1)}`)
      .join(' ');
    const areaPath = `${linePath} L${toX(series.length - 1).toFixed(1)},${(
      padTop + innerH
    ).toFixed(1)} L${toX(0).toFixed(1)},${(padTop + innerH).toFixed(1)} Z`;

    return { min, max, toX, toY, linePath, areaPath, refY: toY(referencePrice) };
  }, [series, referencePrice, innerW, innerH]);

  if (!stats) {
    return (
      <div
        className="flex items-center justify-center border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-500"
        style={{ height }}
      >
        Chart data unavailable
      </div>
    );
  }

  const activePoint =
    hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;
  const strokeColor = positive ? '#16A34A' : '#DC2626';

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const norm = Math.max(0, Math.min(1, (relX - padLeft) / innerW));
    const idx = Math.round(norm * (series.length - 1));
    setHoverIdx(idx);
  };

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mb-1.5 min-h-[18px]">
        {activePoint ? (
          <>
            <span className="text-slate-900 dark:text-slate-100 font-medium">
              {formatPrice(activePoint.p, showDollar)}
            </span>
            <span>{formatPointTimestamp(activePoint.t, range)} ET</span>
          </>
        ) : (
          <>
            <span>High {formatPrice(stats.max, showDollar)}</span>
            <span>Prev Close {formatPrice(referencePrice, showDollar)}</span>
            <span>Low {formatPrice(stats.min, showDollar)}</span>
          </>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto cursor-crosshair overflow-visible"
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoverIdx(null)}
        role="img"
        aria-label="Interactive price history chart"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.18" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Reference previous close dashed line */}
        <line
          x1={padLeft}
          x2={padLeft + innerW}
          y1={stats.refY}
          y2={stats.refY}
          stroke="currentColor"
          strokeWidth={1}
          strokeDasharray="3 3"
          className="text-slate-300 dark:text-slate-700"
        />

        {/* Gradient fill */}
        <path d={stats.areaPath} fill={`url(#${gradientId})`} />

        {/* Price curve */}
        <path
          d={stats.linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Active hover crosshair */}
        {hoverIdx !== null && activePoint && (
          <g>
            <line
              x1={stats.toX(hoverIdx)}
              x2={stats.toX(hoverIdx)}
              y1={padTop}
              y2={padTop + innerH}
              stroke="currentColor"
              strokeWidth={1}
              className="text-slate-400 dark:text-slate-500"
            />
            <circle
              cx={stats.toX(hoverIdx)}
              cy={stats.toY(activePoint.p)}
              r={4}
              fill={strokeColor}
              stroke="white"
              strokeWidth={1.5}
            />
          </g>
        )}
      </svg>
    </div>
  );
}
