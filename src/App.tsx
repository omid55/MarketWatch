import { Download, Moon, RefreshCw, Search, Sun, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConcentrationAnalytics } from './components/ConcentrationAnalytics';
import { MarketKpiStrip } from './components/MarketKpiStrip';
import { StockInspector } from './components/StockInspector';
import {
  TopStocksTable,
  type SortDirection,
  type SortField,
} from './components/TopStocksTable';
import type { MarketRange, MarketSnapshotResponse, RankingMode } from './types/market';

type AssetFilter = 'all' | 'etf' | 'equity';

const TIMEFRAMES: Array<{ id: MarketRange; label: string }> = [
  { id: '1d', label: '1D' },
  { id: '5d', label: '5D' },
  { id: '1mo', label: '1M' },
  { id: '3mo', label: '3M' },
  { id: '1y', label: '1Y' },
];

function isUsRegularMarketHoursNow(): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());

  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
  if (weekday === 'Sat' || weekday === 'Sun') return false;

  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
  const minsSinceMidnight = hour * 60 + minute;
  return minsSinceMidnight >= 9 * 60 + 30 && minsSinceMidnight <= 16 * 60;
}

export default function App() {
  const [range, setRange] = useState<MarketRange>('1d');
  const [mode, setMode] = useState<RankingMode>('companies');
  const [assetFilter, setAssetFilter] = useState<AssetFilter>('all');
  const [data, setData] = useState<MarketSnapshotResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedSymbol, setSelectedSymbol] = useState<string>('VOO');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortField, setSortField] = useState<SortField>('default');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [autoRefresh, setAutoRefresh] = useState<boolean>(true);
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [priceTicks, setPriceTicks] = useState<Record<string, 'up' | 'down'>>({});
  const prevPricesRef = useRef<Record<string, number>>({});
  const tickTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const fetchMarketData = useCallback(
    async (force = false) => {
      if (force) {
        setRefreshing(true);
      } else if (!data) {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams({
          range,
          mode,
          ...(force ? { refresh: '1' } : {}),
        });
        const res = await fetch(`/api/market?${params.toString()}`);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json?.error || `Request failed (${res.status})`);
        }
        const snapshot = json as MarketSnapshotResponse;

        // Detect live price ticks relative to previous snapshot
        const nextTicks: Record<string, 'up' | 'down'> = {};
        const nextPrices: Record<string, number> = {};
        for (const asset of snapshot.assets) {
          nextPrices[asset.symbol] = asset.price;
          const prev = prevPricesRef.current[asset.symbol];
          if (prev !== undefined && asset.price !== prev) {
            nextTicks[asset.symbol] = asset.price > prev ? 'up' : 'down';
          }
        }
        prevPricesRef.current = nextPrices;
        if (Object.keys(nextTicks).length > 0) {
          setPriceTicks(nextTicks);
          if (tickTimerRef.current) window.clearTimeout(tickTimerRef.current);
          tickTimerRef.current = window.setTimeout(() => setPriceTicks({}), 700);
        }

        setData(snapshot);
        setSelectedSymbol((prev) => {
          const exists = snapshot.assets.some((s) => s.symbol === prev);
          return exists ? prev : snapshot.assets[0]?.symbol ?? 'VOO';
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load market quotes');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [range, mode],
  );

  useEffect(() => {
    fetchMarketData(false);
  }, [fetchMarketData]);

  const marketOpenActive = data?.isMarketOpen ?? isUsRegularMarketHoursNow();

  useEffect(() => {
    if (!autoRefresh) return;

    const intervalMs = marketOpenActive ? 5000 : 60000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchMarketData(true);
      }
    }, intervalMs);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isUsRegularMarketHoursNow()) {
        fetchMarketData(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [autoRefresh, marketOpenActive, fetchMarketData]);

  const handleSortChange = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'default' ? 'asc' : 'desc');
    }
  };

  const filteredAndSortedAssets = useMemo(() => {
    if (!data) return [];
    const q = searchQuery.trim().toLowerCase();

    const byGroup = data.assets.filter((item) => {
      if (assetFilter === 'all') return true;
      return item.assetClass === assetFilter;
    });

    const filtered = q
      ? byGroup.filter(
          (s) =>
            s.symbol.toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q) ||
            s.sector.toLowerCase().includes(q),
        )
      : [...byGroup];

    if (sortField === 'default') {
      return sortDirection === 'asc' ? filtered : [...filtered].reverse();
    }

    filtered.sort((a, b) => {
      let aVal = 0;
      let bVal = 0;
      switch (sortField) {
        case 'price':
          aVal = a.price;
          bVal = b.price;
          break;
        case 'change':
          aVal = range === '1d' ? a.dayChangePercent : a.rangeChangePercent;
          bVal = range === '1d' ? b.dayChangePercent : b.rangeChangePercent;
          break;
        case 'marketCap':
          aVal = a.marketCap ?? -1;
          bVal = b.marketCap ?? -1;
          break;
        case 'volume':
          aVal = a.volume;
          bVal = b.volume;
          break;
      }
      return sortDirection === 'asc' ? aVal - bVal : bVal - aVal;
    });

    return filtered;
  }, [data, assetFilter, searchQuery, sortField, sortDirection, range]);

  const selectedStock = useMemo(() => {
    if (!data) return null;
    return (
      data.assets.find((s) => s.symbol === selectedSymbol) ?? data.assets[0] ?? null
    );
  }, [data, selectedSymbol]);

  const handleExportCsv = () => {
    if (!data) return;
    const headers = [
      'Type',
      'Rank',
      'Symbol',
      'Name',
      'Category / Sector',
      'Price (USD)',
      'Day Change %',
      'Market Cap (USD)',
      'S&P 500 Weight %',
      'Volume',
    ];
    const rows = data.assets.map((s) => [
      s.assetClass === 'etf' ? 'ETF' : 'S&P 500 Stock',
      s.rank ?? '-',
      s.symbol,
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.sector}"`,
      s.price.toFixed(2),
      s.dayChangePercent.toFixed(2),
      s.marketCap ?? '',
      s.sp500Weight !== null ? s.sp500Weight.toFixed(2) : '',
      s.volume,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `voo-qqq-fbtc-gld-bnd-sp500-top5-${new Date().toISOString().slice(0, 10)}.csv`,
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Three-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#overview"
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Meridian 500
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#overview"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Overview
            </a>
            <a
              href="#watchlist"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Watchlist
            </a>
            <a
              href="#top5-mix"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Top 5 Mix
            </a>
            <a
              href="#benchmark"
              className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              Benchmark
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => fetchMarketData(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Refreshing' : 'Refresh Quotes'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="overview" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Page Title & Live Session Context */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 [text-wrap:balance]">
              VOO, QQQ, FBTC, GLD, BND &amp; Top 5 S&amp;P 500 Stocks
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              {data?.marketStatusLabel ?? 'Fetching latest US equity & ETF session quotes…'}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Ranking Mode Segmented Control for Top 5 S&P 500 */}
            <div
              role="group"
              aria-label="S&P 500 Top 5 grouping"
              className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
            >
              <button
                type="button"
                onClick={() => setMode('companies')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'companies'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                Top 5 Companies
              </button>
              <button
                type="button"
                onClick={() => setMode('tickers')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  mode === 'tickers'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                All Share Classes
              </button>
            </div>

            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={!data}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>

            {/* Theme Switch */}
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {darkMode ? (
                <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{darkMode ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        {/* Error Banner */}
        {error ? (
          <div
            role="alert"
            className="border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 rounded-xl p-4 flex items-center justify-between gap-4"
          >
            <div>
              <p className="text-sm font-medium text-rose-900 dark:text-rose-200">
                Unable to retrieve live market quotes
              </p>
              <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => fetchMarketData(true)}
              className="px-3.5 py-2 text-xs font-medium rounded-lg bg-rose-700 text-white hover:bg-rose-800 transition-colors whitespace-nowrap shrink-0"
            >
              Retry
            </button>
          </div>
        ) : null}

        {/* 4-Column KPI Strip: VOO, QQQ, FBTC, and Top 5 S&P 500 */}
        <MarketKpiStrip
          data={data}
          loading={loading}
          range={range}
          selectedSymbol={selectedStock?.symbol ?? selectedSymbol}
          onSelectSymbol={(sym) => setSelectedSymbol(sym)}
        />

        {/* Workspace Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-xs">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter VOO, QQQ, FBTC, GLD, BND..."
                aria-label="Filter watchlist instruments"
                className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-slate-600"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>

            {/* Asset Group Filter */}
            <div
              role="group"
              aria-label="Asset class filter"
              className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg self-start sm:self-auto"
            >
              {[
                { id: 'all' as const, label: 'All (10)' },
                { id: 'etf' as const, label: 'ETFs (5)' },
                { id: 'equity' as const, label: 'Top 5 Stocks' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAssetFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    assetFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Timeframe Selector */}
            <div
              role="group"
              aria-label="Chart and return timeframe"
              className="inline-flex items-center p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg"
            >
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setRange(tf.id)}
                  className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    range === tf.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            {/* Auto-refresh toggle */}
            <button
              type="button"
              onClick={() => setAutoRefresh((prev) => !prev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                autoRefresh
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {!autoRefresh
                ? 'Auto-Refresh: Off'
                : marketOpenActive
                  ? 'Auto-Refresh: 5s (Market Open)'
                  : 'Auto-Refresh: Standby (Closed)'}
            </button>
          </div>
        </div>

        {/* Primary 2-Column Workspace: Watchlist Table + Live Inspector */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-8 min-w-0">
            <TopStocksTable
              assets={filteredAndSortedAssets}
              loading={loading}
              range={range}
              selectedSymbol={selectedStock?.symbol ?? selectedSymbol}
              onSelectSymbol={(sym) => setSelectedSymbol(sym)}
              sortField={sortField}
              sortDirection={sortDirection}
              onSortChange={handleSortChange}
              searchQuery={searchQuery}
              priceTicks={priceTicks}
              onClearSearch={() => {
                setSearchQuery('');
                setAssetFilter('all');
              }}
            />
          </div>

          <div className="xl:col-span-4 xl:sticky xl:top-6 min-w-0">
            <StockInspector
              stock={selectedStock}
              range={range}
              loading={loading}
            />
          </div>
        </div>

        {/* Secondary Analytics: Top 5 S&P 500 Capitalization & Benchmark */}
        <ConcentrationAnalytics
          data={data}
          selectedStock={selectedStock}
          selectedSymbol={selectedStock?.symbol ?? selectedSymbol}
          onSelectSymbol={(sym) => setSelectedSymbol(sym)}
          range={range}
        />
      </main>

      {/* Quiet Institutional Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 mt-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Meridian 500 · VOO, QQQ, FBTC, GLD, BND &amp; Top 5 S&amp;P 500 Market Monitor</span>
          <span>
            Live prices via Yahoo Finance &amp; Nasdaq · S&amp;P 500 Index (^GSPC)
          </span>
        </div>
      </footer>
    </div>
  );
}
