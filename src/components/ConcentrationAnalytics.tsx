import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { MarketRange, MarketSnapshotResponse, StockQuote } from '../types/market';
import { formatMarketCap, formatPrice, formatSignedPercent } from '../utils/formatters';
import { InteractivePriceChart } from './InteractivePriceChart';

interface ConcentrationAnalyticsProps {
  data: MarketSnapshotResponse | null;
  selectedStock: StockQuote | null;
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  range: MarketRange;
}

export function ConcentrationAnalytics({
  data,
  selectedStock,
  selectedSymbol,
  onSelectSymbol,
  range,
}: ConcentrationAnalyticsProps) {
  if (!data || data.topStocks.length === 0) return null;

  const maxCap = Math.max(...data.topStocks.map((s) => s.marketCap ?? 0), 1);
  const spxPositive = data.benchmark.changePercent >= 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Top 5 S&P 500 Capitalization & Sector Mix */}
      <section
        id="top5-mix"
        aria-label="Top 5 S&P 500 capitalization and sector mix"
        className="lg:col-span-7 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-5"
      >
        <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Top 5 S&amp;P 500 Capitalization &amp; Sector Mix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Relative market valuation and index weight across the 5 largest S&amp;P 500 equities
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
            {data.top5CombinedWeight.toFixed(1)}% of S&amp;P 500
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {data.topStocks.map((stock) => {
            const cap = stock.marketCap ?? 0;
            const widthPct = (cap / maxCap) * 100;
            const isSelected = stock.symbol === selectedSymbol;
            return (
              <button
                key={stock.symbol}
                type="button"
                onClick={() => onSelectSymbol(stock.symbol)}
                className={`w-full text-left group rounded-lg px-2 py-1.5 -mx-2 transition-colors ${
                  isSelected
                    ? 'bg-slate-100 dark:bg-slate-800/80'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-slate-400 w-5 shrink-0">
                      #{stock.rank}
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 w-14 shrink-0">
                      {stock.symbol}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {stock.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                    <span className="text-slate-900 dark:text-slate-100 font-medium">
                      {formatMarketCap(cap)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 w-12 text-right">
                      {(stock.sp500Weight ?? 0).toFixed(2)}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-colors ${
                      isSelected
                        ? 'bg-slate-900 dark:bg-slate-100'
                        : 'bg-slate-400 group-hover:bg-slate-700 dark:bg-slate-600 dark:group-hover:bg-slate-300'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* GICS Sector Breakdown Table */}
        <div className="mt-6 pt-5 border-t border-slate-100 dark:border-slate-800">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-3">
            Top 5 GICS Sector Allocation
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Sector</th>
                  <th className="py-2 px-3 text-right font-medium">Stocks</th>
                  <th className="py-2 px-3 text-right font-medium">Combined Cap</th>
                  <th className="py-2 px-3 text-right font-medium">Top 5 Share</th>
                  <th className="py-2 pl-3 text-right font-medium">Session Move</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {data.sectors.map((sec) => {
                  const pos = sec.avgDayChangePercent >= 0;
                  return (
                    <tr key={sec.sector}>
                      <td className="py-2.5 pr-3 font-medium text-slate-900 dark:text-slate-100">
                        {sec.sector}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {sec.count}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatMarketCap(sec.marketCap)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {sec.shareOfTop5.toFixed(1)}%
                      </td>
                      <td
                        className={`py-2.5 pl-3 text-right font-mono tabular-nums font-medium ${
                          pos
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatSignedPercent(sec.avgDayChangePercent)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* S&P 500 Benchmark Panel */}
      <section
        id="benchmark"
        aria-label="S&P 500 Index Benchmark"
        className="lg:col-span-5 border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl p-5 flex flex-col justify-between gap-5"
      >
        <div>
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Index Benchmark · S&amp;P Dow Jones
              </div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {data.benchmark.name} ({data.benchmark.symbol})
              </h2>
            </div>
            <div className="text-right">
              <div className="font-mono text-xl font-semibold tabular-nums text-slate-900 dark:text-slate-50">
                {formatPrice(data.benchmark.price, false)}
              </div>
              <div
                className={`inline-flex items-center gap-0.5 font-mono text-xs font-medium tabular-nums ${
                  spxPositive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {spxPositive ? (
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {formatSignedPercent(data.benchmark.changePercent)}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <InteractivePriceChart
              series={data.benchmark.series}
              referencePrice={data.benchmark.previousClose}
              range={range}
              positive={spxPositive}
              showDollar={false}
              height={185}
            />
          </div>
        </div>

        {/* Relative Performance Comparison */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Benchmark vs. Selected Asset
            </span>
            {selectedStock ? (
              <span className="font-mono text-slate-500 dark:text-slate-400">
                SPX vs {selectedStock.symbol}
              </span>
            ) : null}
          </div>

          {selectedStock ? (
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                <div className="text-slate-500 dark:text-slate-400">S&amp;P 500 Session</div>
                <div
                  className={`font-mono text-base font-semibold tabular-nums mt-1 ${
                    spxPositive
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {formatSignedPercent(data.benchmark.changePercent)}
                </div>
                <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                  52W: {formatPrice(data.benchmark.fiftyTwoWeekLow, false)}–
                  {formatPrice(data.benchmark.fiftyTwoWeekHigh, false)}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50">
                <div className="text-slate-500 dark:text-slate-400">
                  {selectedStock.symbol} Spread vs SPX
                </div>
                {(() => {
                  const spread =
                    selectedStock.dayChangePercent - data.benchmark.changePercent;
                  const spreadPos = spread >= 0;
                  return (
                    <>
                      <div
                        className={`font-mono text-base font-semibold tabular-nums mt-1 ${
                          spreadPos
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {formatSignedPercent(spread)}
                      </div>
                      <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                        {selectedStock.symbol} today:{' '}
                        {formatSignedPercent(selectedStock.dayChangePercent)}
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
