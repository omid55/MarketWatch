import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { MarketRange, MarketSnapshotResponse } from '../types/market';
import {
  formatMarketCap,
  formatPrice,
  formatSignedCurrency,
  formatSignedPercent,
} from '../utils/formatters';

interface MarketKpiStripProps {
  data: MarketSnapshotResponse | null;
  loading: boolean;
  range: MarketRange;
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
}

export function MarketKpiStrip({
  data,
  loading,
  range,
  selectedSymbol,
  onSelectSymbol,
}: MarketKpiStripProps) {
  if (loading && !data) {
    return (
      <section
        aria-label="Core funds and Top 5 S&P 500 summary"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-px border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden"
      >
        {[0, 1, 2, 3, 4, 5].map((idx) => (
          <div key={idx} className="p-4 bg-white dark:bg-slate-900 space-y-2.5 animate-pulse">
            <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-6 w-28 bg-slate-200 dark:bg-slate-800 rounded" />
            <div className="h-3.5 w-20 bg-slate-100 dark:bg-slate-800/70 rounded" />
          </div>
        ))}
      </section>
    );
  }

  if (!data) return null;

  const {
    etfs,
    topStocks,
    top5CombinedMarketCap,
    top5CombinedWeight,
    top5WeightedChangePercent,
  } = data;

  const basketPositive = top5WeightedChangePercent >= 0;
  const topEquity = topStocks[0];

  return (
    <section
      aria-label="Core funds and Top 5 S&P 500 summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-px border border-slate-200 dark:border-slate-800 bg-slate-200 dark:bg-slate-800 rounded-xl overflow-hidden"
    >
      {/* KPIs 1-5: VOO, QQQ, FBTC, GLD, BND */}
      {etfs.map((etf) => {
        const activeChangePct =
          range === '1d' ? etf.dayChangePercent : etf.rangeChangePercent;
        const activeChangeVal = range === '1d' ? etf.dayChange : etf.rangeChange;
        const positive = activeChangePct >= 0;
        const isSelected = selectedSymbol === etf.symbol;

        return (
          <button
            key={etf.symbol}
            type="button"
            onClick={() => onSelectSymbol(etf.symbol)}
            className={`p-4 flex flex-col justify-between gap-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 ${
              isSelected
                ? 'bg-slate-100 dark:bg-slate-800'
                : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/60'
            }`}
          >
            <div className="w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate pr-2">{etf.name}</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 shrink-0">
                {etf.symbol}
              </span>
            </div>
            <div className="w-full flex items-baseline justify-between gap-2">
              <span className="font-mono text-xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
                {formatPrice(etf.price)}
              </span>
              <span
                className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums shrink-0 ${
                  positive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {positive ? (
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {formatSignedPercent(activeChangePct)}
              </span>
            </div>
            <div className="w-full flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>{formatSignedCurrency(activeChangeVal)}</span>
              <span>
                {formatPrice(etf.dayLow, false)}–{formatPrice(etf.dayHigh, false)}
              </span>
            </div>
          </button>
        );
      })}

      {/* KPI 6: Top 5 S&P 500 Combined */}
      <button
        type="button"
        onClick={() => topEquity && onSelectSymbol(topEquity.symbol)}
        className="p-4 flex flex-col justify-between gap-1.5 text-left bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400"
      >
        <div className="w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate pr-2">Top 5 S&amp;P 500</span>
          <span className="font-mono shrink-0">{top5CombinedWeight.toFixed(1)}% wt</span>
        </div>
        <div className="w-full flex items-baseline justify-between gap-2">
          <span className="font-mono text-xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
            {formatMarketCap(top5CombinedMarketCap)}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums shrink-0 ${
              basketPositive
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {basketPositive ? (
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {formatSignedPercent(top5WeightedChangePercent)}
          </span>
        </div>
        <div className="w-full flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span className="truncate pr-1">
            #1 {topEquity?.symbol} {formatPrice(topEquity?.price ?? 0)}
          </span>
          <span className="font-mono tabular-nums shrink-0">Cap-Wt 1D</span>
        </div>
      </button>
    </section>
  );
}
