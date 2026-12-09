import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { MarketRange, StockQuote } from '../types/market';
import {
  formatMarketCap,
  formatPointTimestamp,
  formatPrice,
  formatSignedCurrency,
  formatSignedPercent,
  formatVolume,
} from '../utils/formatters';
import { InteractivePriceChart } from './InteractivePriceChart';

interface StockInspectorProps {
  stock: StockQuote | null;
  range: MarketRange;
  loading: boolean;
}

const RANGE_DISPLAY: Record<MarketRange, string> = {
  '1d': 'Today',
  '5d': '5 Days',
  '1mo': '1 Month',
  '3mo': '3 Months',
  '1y': '1 Year',
};

export function StockInspector({ stock, range, loading }: StockInspectorProps) {
  if (loading && !stock) {
    return (
      <aside className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-5 space-y-5 animate-pulse">
        <div className="space-y-2">
          <div className="h-4 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-6 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
        <div className="h-10 w-40 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-48 w-full bg-slate-100 dark:bg-slate-800/70 rounded-lg" />
        <div className="grid grid-cols-2 gap-3 pt-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800/60 rounded" />
          ))}
        </div>
      </aside>
    );
  }

  if (!stock) {
    return (
      <aside className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Select VOO, QQQ, FBTC, or a Top 5 S&amp;P 500 stock from the table to inspect live metrics and chart history.
      </aside>
    );
  }

  const activeChangePct =
    range === '1d' ? stock.dayChangePercent : stock.rangeChangePercent;
  const activeChangeVal = range === '1d' ? stock.dayChange : stock.rangeChange;
  const positive = activeChangePct >= 0;

  const week52Span = stock.fiftyTwoWeekHigh - stock.fiftyTwoWeekLow;
  const week52Pos =
    week52Span > 0
      ? Math.max(
          0,
          Math.min(100, ((stock.price - stock.fiftyTwoWeekLow) / week52Span) * 100),
        )
      : 50;

  const isEtf = stock.assetClass === 'etf';

  return (
    <aside
      aria-label={`Detailed quote for ${stock.name}`}
      className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-5 flex flex-col gap-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isEtf
              ? `Fund · ${stock.exchange} · ${stock.sector}`
              : `S&P 500 Rank #${stock.rank} · ${stock.exchange} · ${stock.sector}`}
          </div>
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-50 mt-0.5 truncate">
            {stock.name}
          </h3>
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {stock.subIndustry} · {stock.headquarters}
          </div>
        </div>
        <span className="font-mono text-xs font-semibold px-2 py-1 rounded bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200 shrink-0">
          {stock.symbol}
        </span>
      </div>

      {/* Live Price Readout */}
      <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-baseline gap-3 flex-wrap">
          <span className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-50">
            {formatPrice(stock.price)}
          </span>
          <span
            className={`inline-flex items-center gap-0.5 font-mono text-sm font-medium tabular-nums ${
              positive
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {positive ? (
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
            )}
            {formatSignedCurrency(activeChangeVal)} ({formatSignedPercent(activeChangePct)})
          </span>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
          {RANGE_DISPLAY[range]} return · Last quote{' '}
          {formatPointTimestamp(stock.marketTime, '1d')} ET
        </div>
      </div>

      {/* Interactive Chart */}
      <InteractivePriceChart
        series={stock.series}
        referencePrice={stock.previousClose}
        range={range}
        positive={positive}
        height={190}
      />

      {/* 52-Week Range Track */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>52-Week Range</span>
          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
            {formatPrice(stock.fiftyTwoWeekLow)} – {formatPrice(stock.fiftyTwoWeekHigh)}
          </span>
        </div>
        <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full relative">
          <div
            className="h-full bg-slate-300 dark:bg-slate-600 rounded-full"
            style={{ width: `${week52Pos}%` }}
          />
          <div
            className="w-2.5 h-2.5 rounded-full bg-slate-900 dark:bg-slate-100 border-2 border-white dark:border-slate-900 absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
            style={{ left: `${week52Pos}%` }}
          />
        </div>
      </div>

      {/* Key Fundamentals Grid */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
        {isEtf ? (
          <>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Expense Ratio</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {stock.expenseRatio ?? '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Beta (vs S&amp;P 500)</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {stock.beta !== null && stock.beta !== undefined
                  ? stock.beta.toFixed(2)
                  : '—'}
              </dd>
            </div>
          </>
        ) : (
          <>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">Market Cap</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {stock.marketCap ? formatMarketCap(stock.marketCap) : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500 dark:text-slate-400">S&amp;P 500 Weight</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                {stock.sp500Weight !== null ? `${stock.sp500Weight.toFixed(2)}%` : '—'}
              </dd>
            </div>
          </>
        )}
        <div>
          <dt className="text-slate-500 dark:text-slate-400">Day Open</dt>
          <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatPrice(stock.open)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">Prev Close</dt>
          <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatPrice(stock.previousClose)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">Day Range</dt>
          <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatPrice(stock.dayLow)} – {formatPrice(stock.dayHigh)}
          </dd>
        </div>
        <div>
          <dt className="text-slate-500 dark:text-slate-400">Volume</dt>
          <dd className="font-mono font-medium tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
            {formatVolume(stock.volume)}
          </dd>
        </div>
      </dl>
    </aside>
  );
}
