import { ArrowDown, ArrowDownRight, ArrowUp, ArrowUpDown, ArrowUpRight } from 'lucide-react';
import type { MarketRange, StockQuote } from '../types/market';
import {
  formatMarketCap,
  formatPrice,
  formatSignedCurrency,
  formatSignedPercent,
  formatVolume,
} from '../utils/formatters';
import { Sparkline } from './Sparkline';

export type SortField = 'default' | 'price' | 'change' | 'marketCap' | 'volume';
export type SortDirection = 'asc' | 'desc';

interface TopStocksTableProps {
  assets: StockQuote[];
  loading: boolean;
  range: MarketRange;
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortChange: (field: SortField) => void;
  searchQuery: string;
  onClearSearch: () => void;
  priceTicks?: Record<string, 'up' | 'down'>;
}

const RANGE_LABELS: Record<MarketRange, string> = {
  '1d': '1D',
  '5d': '5D',
  '1mo': '1M',
  '3mo': '3M',
  '1y': '1Y',
};

export function TopStocksTable({
  assets,
  loading,
  range,
  selectedSymbol,
  onSelectSymbol,
  sortField,
  sortDirection,
  onSortChange,
  searchQuery,
  onClearSearch,
  priceTicks = {},
}: TopStocksTableProps) {
  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 opacity-40" aria-hidden="true" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-slate-900 dark:text-slate-100" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3 h-3 text-slate-900 dark:text-slate-100" aria-hidden="true" />
    );
  };

  return (
    <div
      id="watchlist"
      className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Core ETFs &amp; Top 5 S&amp;P 500 Equities
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Live prices for VOO, QQQ, FBTC, GLD, BND and the 5 largest S&amp;P 500 companies by market capitalization
          </p>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
          {loading ? 'Updating…' : `${assets.length} instruments`}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-900/60">
              <th className="py-2.5 pl-5 pr-2 w-14">
                <button
                  type="button"
                  onClick={() => onSortChange('default')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap"
                >
                  <span>#</span>
                  {renderSortIcon('default')}
                </button>
              </th>
              <th className="py-2.5 px-3 min-w-[210px]">Asset</th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => onSortChange('price')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap ml-auto"
                >
                  <span>Price</span>
                  {renderSortIcon('price')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => onSortChange('change')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap ml-auto"
                >
                  <span>{RANGE_LABELS[range]} Change</span>
                  {renderSortIcon('change')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => onSortChange('marketCap')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap ml-auto"
                >
                  <span>Cap / Info</span>
                  {renderSortIcon('marketCap')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right hidden md:table-cell">
                <button
                  type="button"
                  onClick={() => onSortChange('volume')}
                  className="inline-flex items-center justify-end gap-1 hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap ml-auto"
                >
                  <span>Volume</span>
                  {renderSortIcon('volume')}
                </button>
              </th>
              <th className="py-2.5 px-3 text-right hidden sm:table-cell w-[124px]">
                {RANGE_LABELS[range]} Trend
              </th>
              <th className="py-2.5 pl-3 pr-5 text-right hidden lg:table-cell w-[132px]">
                Day Range
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {loading && assets.length === 0 ? (
              Array.from({ length: 8 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-3 pl-5 pr-2">
                    <div className="h-4 w-7 bg-slate-200 dark:bg-slate-800 rounded" />
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-slate-200 dark:bg-slate-800 shrink-0" />
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
                        <div className="h-3 w-24 bg-slate-100 dark:bg-slate-800/70 rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="h-4 w-14 bg-slate-200 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                  <td className="py-3 px-3 text-right">
                    <div className="h-4 w-16 bg-slate-200 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                  <td className="py-3 px-3 text-right hidden md:table-cell">
                    <div className="h-4 w-12 bg-slate-200 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                  <td className="py-3 px-3 hidden sm:table-cell">
                    <div className="h-7 w-24 bg-slate-100 dark:bg-slate-800/70 rounded ml-auto" />
                  </td>
                  <td className="py-3 pl-3 pr-5 hidden lg:table-cell">
                    <div className="h-2 w-24 bg-slate-200 dark:bg-slate-800 rounded ml-auto" />
                  </td>
                </tr>
              ))
            ) : assets.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 px-5 text-center">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    No instruments match &ldquo;{searchQuery}&rdquo;
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Try searching for VOO, QQQ, FBTC, GLD, BND, or a Top 5 S&amp;P 500 ticker (e.g. AAPL, MSFT, NVDA).
                  </p>
                  <button
                    type="button"
                    onClick={onClearSearch}
                    className="mt-4 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors"
                  >
                    Reset Filter
                  </button>
                </td>
              </tr>
            ) : (
              assets.map((asset) => {
                const isSelected = asset.symbol === selectedSymbol;
                const changePct =
                  range === '1d' ? asset.dayChangePercent : asset.rangeChangePercent;
                const changeVal = range === '1d' ? asset.dayChange : asset.rangeChange;
                const positive = changePct >= 0;

                const daySpan = asset.dayHigh - asset.dayLow;
                const dayPos =
                  daySpan > 0
                    ? Math.max(0, Math.min(100, ((asset.price - asset.dayLow) / daySpan) * 100))
                    : 50;

                return (
                  <tr
                    key={asset.symbol}
                    onClick={() => onSelectSymbol(asset.symbol)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectSymbol(asset.symbol);
                      }
                    }}
                    aria-selected={isSelected}
                    className={`cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-slate-400 ${
                      isSelected
                        ? 'bg-slate-100/90 dark:bg-slate-800/80'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3 pl-5 pr-2 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {asset.assetClass === 'etf'
                        ? 'ETF'
                        : `#${String(asset.rank ?? '').padStart(2, '0')}`}
                    </td>

                    <td className="py-3 px-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-9 rounded-lg flex items-center justify-center font-mono text-[11px] font-semibold tracking-tight shrink-0 border ${
                            isSelected
                              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                              : 'bg-slate-100 text-slate-800 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {asset.symbol}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate max-w-[220px]">
                            {asset.name}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                            {asset.sector} · {asset.exchange}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td
                      className={`py-3 px-3 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap transition-colors duration-300 ${
                        priceTicks[asset.symbol] === 'up'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : priceTicks[asset.symbol] === 'down'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-900 dark:text-slate-50'
                      }`}
                    >
                      {formatPrice(asset.price)}
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div
                        className={`inline-flex items-center justify-end gap-0.5 font-mono text-xs font-medium tabular-nums ${
                          positive
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {positive ? (
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        )}
                        <span>{formatSignedPercent(changePct)}</span>
                      </div>
                      <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        {formatSignedCurrency(changeVal)}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {asset.assetClass === 'equity' && asset.marketCap ? (
                        <>
                          <div className="font-mono text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100">
                            {formatMarketCap(asset.marketCap)}
                          </div>
                          <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {asset.sp500Weight?.toFixed(2)}% wt
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="font-mono text-xs font-medium tabular-nums text-slate-900 dark:text-slate-100">
                            {asset.expenseRatio ?? '—'} ER
                          </div>
                          <div className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {asset.beta !== null && asset.beta !== undefined
                              ? `${asset.beta.toFixed(2)} beta`
                              : asset.headquarters}
                          </div>
                        </>
                      )}
                    </td>

                    <td className="py-3 px-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 hidden md:table-cell whitespace-nowrap">
                      {formatVolume(asset.volume)}
                    </td>

                    <td className="py-3 px-3 hidden sm:table-cell">
                      <div className="flex justify-end">
                        <Sparkline
                          series={asset.series}
                          referencePrice={asset.previousClose}
                          positive={positive}
                        />
                      </div>
                    </td>

                    <td className="py-3 pl-3 pr-5 hidden lg:table-cell">
                      <div className="flex flex-col items-end gap-1">
                        <div className="w-24 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full relative overflow-visible">
                          <div
                            className="w-2 h-2 rounded-full bg-slate-900 dark:bg-slate-100 absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
                            style={{ left: `${dayPos}%` }}
                          />
                        </div>
                        <div className="w-24 flex items-center justify-between font-mono text-[10px] tabular-nums text-slate-500 dark:text-slate-400">
                          <span>{formatPrice(asset.dayLow, false)}</span>
                          <span>{formatPrice(asset.dayHigh, false)}</span>
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
