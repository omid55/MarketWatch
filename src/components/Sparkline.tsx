import type { PricePoint } from '../types/market';

interface SparklineProps {
  series: PricePoint[];
  referencePrice: number;
  positive: boolean;
  width?: number;
  height?: number;
}

export function Sparkline({
  series,
  referencePrice,
  positive,
  width = 104,
  height = 28,
}: SparklineProps) {
  if (!series || series.length < 2) {
    return (
      <div
        className="flex items-center justify-center text-[11px] font-mono text-slate-400"
        style={{ width, height }}
      >
        —
      </div>
    );
  }

  const prices = series.map((pt) => pt.p);
  const minVal = Math.min(...prices, referencePrice);
  const maxVal = Math.max(...prices, referencePrice);
  const span = maxVal - minVal || 1;
  const padY = 3;
  const innerH = height - padY * 2;

  const toX = (i: number) => (i / (series.length - 1)) * width;
  const toY = (p: number) => padY + innerH - ((p - minVal) / span) * innerH;

  const linePath = series
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(i).toFixed(1)},${toY(pt.p).toFixed(1)}`)
    .join(' ');

  const refY = toY(referencePrice);
  const strokeColor = positive ? '#16A34A' : '#DC2626';

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-hidden="true"
    >
      <line
        x1={0}
        x2={width}
        y1={refY}
        y2={refY}
        stroke="currentColor"
        strokeOpacity={0.22}
        strokeWidth={1}
        strokeDasharray="2 2"
        className="text-slate-400 dark:text-slate-600"
      />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
