import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  IndexBenchmark,
  MarketRange,
  MarketSnapshotResponse,
  PricePoint,
  RankingMode,
  SectorSummary,
  SessionPhase,
  StockQuote,
} from './src/types/market.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

interface Constituent {
  symbol: string;
  nasdaqSymbol: string;
  yahooSymbol: string;
  security: string;
  sector: string;
  subIndustry: string;
  headquarters: string;
  cik: string;
  founded: string;
}

interface NasdaqScreenerRow {
  symbol: string;
  name: string;
  lastsale: string;
  marketCap: string;
  volume: string;
  sector: string;
  industry: string;
}

interface EtfMetaConfig {
  symbol: string;
  name: string;
  category: string;
  subCategory: string;
  issuer: string;
  fallbackExpenseRatio: string;
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const FEATURED_ETFS: EtfMetaConfig[] = [
  {
    symbol: 'VOO',
    name: 'Vanguard S&P 500 ETF',
    category: 'Large Blend Equity ETF',
    subCategory: 'Tracks S&P 500 Index',
    issuer: 'Vanguard',
    fallbackExpenseRatio: '0.03%',
  },
  {
    symbol: 'QQQ',
    name: 'Invesco QQQ Trust',
    category: 'Large Growth Equity ETF',
    subCategory: 'Tracks Nasdaq-100 Index',
    issuer: 'Invesco',
    fallbackExpenseRatio: '0.20%',
  },
  {
    symbol: 'FBTC',
    name: 'Fidelity Wise Origin Bitcoin Fund',
    category: 'Spot Bitcoin ETP',
    subCategory: 'Tracks Spot Bitcoin Price',
    issuer: 'Fidelity',
    fallbackExpenseRatio: '0.25%',
  },
  {
    symbol: 'GLD',
    name: 'SPDR Gold Shares',
    category: 'Physical Gold Commodity ETF',
    subCategory: 'Tracks Gold Bullion Spot Price',
    issuer: 'State Street SPDR',
    fallbackExpenseRatio: '0.40%',
  },
  {
    symbol: 'BND',
    name: 'Vanguard Total Bond Market ETF',
    category: 'Investment-Grade Fixed Income ETF',
    subCategory: 'Tracks Bloomberg US Aggregate Bond',
    issuer: 'Vanguard',
    fallbackExpenseRatio: '0.03%',
  },
];

let constituentsCache: CacheEntry<Constituent[]> | null = null;
let screenerCache: CacheEntry<Map<string, NasdaqScreenerRow>> | null = null;
const etfSummaryCache = new Map<string, CacheEntry<{ expenseRatio?: string; beta?: number | null }>>();
const snapshotCache = new Map<string, CacheEntry<MarketSnapshotResponse>>();

const VALID_RANGES: Record<MarketRange, { range: string; interval: string }> = {
  '1d': { range: '1d', interval: '5m' },
  '5d': { range: '5d', interval: '15m' },
  '1mo': { range: '1mo', interval: '1d' },
  '3mo': { range: '3mo', interval: '1d' },
  '1y': { range: '1y', interval: '1wk' },
};

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

async function fetchSp500Constituents(): Promise<Constituent[]> {
  const now = Date.now();
  if (constituentsCache && constituentsCache.expiresAt > now) {
    return constituentsCache.data;
  }

  const res = await fetch(
    'https://raw.githubusercontent.com/datasets/s-and-p-500-companies/main/data/constituents.csv',
    { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(8000) },
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch S&P 500 constituents (${res.status})`);
  }

  const text = await res.text();
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const parsed: Constituent[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    if (cols.length < 7) continue;
    const rawSymbol = cols[0].trim();
    parsed.push({
      symbol: rawSymbol,
      nasdaqSymbol: rawSymbol.replace(/\./g, '/'),
      yahooSymbol: rawSymbol.replace(/\./g, '-'),
      security: cols[1].trim(),
      sector: cols[2].trim(),
      subIndustry: cols[3].trim(),
      headquarters: cols[4].trim(),
      cik: cols[6].trim(),
      founded: (cols[7] || '').trim(),
    });
  }

  if (parsed.length < 400) {
    throw new Error('Unexpected S&P 500 constituent list length');
  }

  constituentsCache = { data: parsed, expiresAt: now + 6 * 60 * 60 * 1000 };
  return parsed;
}

async function fetchNasdaqScreener(): Promise<Map<string, NasdaqScreenerRow>> {
  const now = Date.now();
  if (screenerCache && screenerCache.expiresAt > now) {
    return screenerCache.data;
  }

  const res = await fetch(
    'https://api.nasdaq.com/api/screener/stocks?tableonly=true&download=true',
    {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Nasdaq screener (${res.status})`);
  }

  const json = (await res.json()) as {
    data?: { rows?: NasdaqScreenerRow[] };
  };
  const rows = json?.data?.rows;
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('Nasdaq screener returned empty rows');
  }

  const map = new Map<string, NasdaqScreenerRow>();
  for (const row of rows) {
    if (row.symbol) {
      map.set(row.symbol.trim().toUpperCase(), row);
    }
  }

  screenerCache = { data: map, expiresAt: now + 2 * 60 * 1000 };
  return map;
}

async function fetchNasdaqEtfSummary(
  symbol: string,
): Promise<{ expenseRatio?: string; beta?: number | null }> {
  const now = Date.now();
  const cached = etfSummaryCache.get(symbol);
  if (cached && cached.expiresAt > now) {
    return cached.data;
  }

  try {
    const res = await fetch(
      `https://api.nasdaq.com/api/quote/${encodeURIComponent(symbol)}/summary?assetclass=etf`,
      {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) {
      return {};
    }
    const json = (await res.json()) as {
      data?: {
        summaryData?: {
          ExpenseRatio?: { value?: string };
          Beta?: { value?: number | string };
        };
      };
    };
    const summary = json?.data?.summaryData;
    const rawExpense = summary?.ExpenseRatio?.value;
    const expenseRatio =
      rawExpense && rawExpense !== 'N/A' ? String(rawExpense).trim() : undefined;
    const rawBeta = Number(summary?.Beta?.value);
    const beta = Number.isFinite(rawBeta) ? Number(rawBeta.toFixed(2)) : null;

    const result = { expenseRatio, beta };
    etfSummaryCache.set(symbol, { data: result, expiresAt: now + 30 * 60 * 1000 });
    return result;
  } catch {
    return {};
  }
}

interface YahooChartResult {
  meta: {
    symbol: string;
    shortName?: string;
    longName?: string;
    exchangeName?: string;
    fullExchangeName?: string;
    regularMarketPrice?: number;
    regularMarketChangePercent?: number;
    regularMarketDayHigh?: number;
    regularMarketDayLow?: number;
    regularMarketVolume?: number;
    regularMarketTime?: number;
    fiftyTwoWeekHigh?: number;
    fiftyTwoWeekLow?: number;
    chartPreviousClose?: number;
    previousClose?: number;
    currentTradingPeriod?: {
      pre?: { start?: number; end?: number };
      regular?: { start?: number; end?: number };
      post?: { start?: number; end?: number };
    };
  };
  timestamp?: number[];
  indicators?: {
    quote?: Array<{
      open?: Array<number | null>;
      close?: Array<number | null>;
    }>;
  };
}

async function fetchYahooChart(
  yahooSymbol: string,
  range: MarketRange,
): Promise<YahooChartResult> {
  const cfg = VALID_RANGES[range];
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
    yahooSymbol,
  )}?interval=${cfg.interval}&range=${cfg.range}`;

  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Yahoo chart request failed for ${yahooSymbol} (${res.status})`);
  }

  const json = (await res.json()) as {
    chart?: { result?: YahooChartResult[]; error?: { description?: string } };
  };
  const result = json?.chart?.result?.[0];
  if (!result || !result.meta) {
    throw new Error(`Missing chart data for ${yahooSymbol}`);
  }
  return result;
}

function extractSeries(result: YahooChartResult, maxPoints = 72): PricePoint[] {
  const timestamps = result.timestamp ?? [];
  const closes = result.indicators?.quote?.[0]?.close ?? [];
  const raw: PricePoint[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const p = closes[i];
    const t = timestamps[i];
    if (typeof t === 'number' && typeof p === 'number' && Number.isFinite(p)) {
      raw.push({ t, p: Number(p.toFixed(2)) });
    }
  }

  if (raw.length <= maxPoints) return raw;
  const step = (raw.length - 1) / (maxPoints - 1);
  const sampled: PricePoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    sampled.push(raw[Math.round(i * step)]);
  }
  return sampled;
}

function getMarketSessionInfo(meta: YahooChartResult['meta']): {
  isMarketOpen: boolean;
  sessionPhase: SessionPhase;
  marketStatusLabel: string;
} {
  const nowSec = Math.floor(Date.now() / 1000);
  const preStart = meta.currentTradingPeriod?.pre?.start;
  const preEnd = meta.currentTradingPeriod?.pre?.end;
  const regStart = meta.currentTradingPeriod?.regular?.start;
  const regEnd = meta.currentTradingPeriod?.regular?.end;
  const postStart = meta.currentTradingPeriod?.post?.start;
  const postEnd = meta.currentTradingPeriod?.post?.end;
  const marketTime = meta.regularMarketTime ?? nowSec;

  const formattedTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(marketTime * 1000));

  if (regStart && regEnd && nowSec >= regStart && nowSec <= regEnd) {
    return {
      isMarketOpen: true,
      sessionPhase: 'regular',
      marketStatusLabel: `US Market Open · Regular Session · Last tick ${formattedTime} ET`,
    };
  }
  if (preStart && preEnd && nowSec >= preStart && nowSec < preEnd) {
    return {
      isMarketOpen: false,
      sessionPhase: 'pre',
      marketStatusLabel: `Pre-Market Hours · Regular session opens 09:30 ET`,
    };
  }
  if (postStart && postEnd && nowSec > postStart && nowSec <= postEnd) {
    return {
      isMarketOpen: false,
      sessionPhase: 'post',
      marketStatusLabel: `After-Hours · Regular close ${formattedTime} ET`,
    };
  }
  return {
    isMarketOpen: false,
    sessionPhase: 'closed',
    marketStatusLabel: `Market Closed · Last Trade ${formattedTime} ET`,
  };
}

function computePriceFields(chart: YahooChartResult, fallbackPrice = 0) {
  const meta = chart.meta;
  const price = Number((meta.regularMarketPrice ?? fallbackPrice).toFixed(2));
  const series = extractSeries(chart);

  const openArr = chart.indicators?.quote?.[0]?.open ?? [];
  const firstValidOpen = openArr.find(
    (v): v is number => typeof v === 'number' && Number.isFinite(v),
  );
  const open = Number((firstValidOpen ?? price).toFixed(2));

  const rangePrevClose = Number(
    (meta.chartPreviousClose ?? series[0]?.p ?? price).toFixed(2),
  );

  const dayChangePercent =
    typeof meta.regularMarketChangePercent === 'number'
      ? Number(meta.regularMarketChangePercent.toFixed(2))
      : rangePrevClose > 0
        ? Number((((price - rangePrevClose) / rangePrevClose) * 100).toFixed(2))
        : 0;

  const dayPrevClose =
    dayChangePercent !== -100 ? price / (1 + dayChangePercent / 100) : price;
  const dayChange = Number((price - dayPrevClose).toFixed(2));

  const rangeChange = Number((price - rangePrevClose).toFixed(2));
  const rangeChangePercent =
    rangePrevClose > 0
      ? Number((((price - rangePrevClose) / rangePrevClose) * 100).toFixed(2))
      : 0;

  return {
    meta,
    price,
    series,
    open,
    previousClose: rangePrevClose,
    dayChange,
    dayChangePercent,
    rangeChange,
    rangeChangePercent,
    dayHigh: Number((meta.regularMarketDayHigh ?? price).toFixed(2)),
    dayLow: Number((meta.regularMarketDayLow ?? price).toFixed(2)),
    fiftyTwoWeekHigh: Number((meta.fiftyTwoWeekHigh ?? price).toFixed(2)),
    fiftyTwoWeekLow: Number((meta.fiftyTwoWeekLow ?? price).toFixed(2)),
    volume: meta.regularMarketVolume ?? 0,
    marketTime: meta.regularMarketTime ?? Math.floor(Date.now() / 1000),
  };
}

async function buildMarketSnapshot(
  range: MarketRange,
  mode: RankingMode,
  forceRefresh = false,
): Promise<MarketSnapshotResponse> {
  const cacheKey = `${range}:${mode}`;
  const now = Date.now();
  if (!forceRefresh) {
    const cached = snapshotCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }
  }

  const [constituents, screenerMap] = await Promise.all([
    fetchSp500Constituents(),
    fetchNasdaqScreener(),
  ]);

  interface RankedCandidate {
    constituent: Constituent;
    screenerPrice: number;
    screenerMarketCap: number;
    screenerVolume: number;
  }

  const allMatched: RankedCandidate[] = [];
  for (const c of constituents) {
    const row = screenerMap.get(c.nasdaqSymbol.toUpperCase());
    if (!row) continue;
    const cap = Number(row.marketCap);
    const price = Number(String(row.lastsale).replace(/[^0-9.]/g, ''));
    const vol = Number(row.volume) || 0;
    if (!Number.isFinite(cap) || cap <= 0 || !Number.isFinite(price) || price <= 0) {
      continue;
    }
    allMatched.push({
      constituent: c,
      screenerPrice: price,
      screenerMarketCap: cap,
      screenerVolume: vol,
    });
  }

  allMatched.sort((a, b) => b.screenerMarketCap - a.screenerMarketCap);

  // Deduplicate by CIK so dual-class stocks aren't double-counted in total S&P 500 cap
  const seenCiksForTotal = new Set<string>();
  let totalSp500MarketCap = 0;
  for (const item of allMatched) {
    const cikKey = item.constituent.cik || item.constituent.symbol;
    if (seenCiksForTotal.has(cikKey)) continue;
    seenCiksForTotal.add(cikKey);
    totalSp500MarketCap += item.screenerMarketCap;
  }

  // Pick top 7 candidates so minor live-tick rank flips among the top 5 are captured accurately
  const candidates: RankedCandidate[] = [];
  const seenCiks = new Set<string>();
  for (const item of allMatched) {
    if (mode === 'companies') {
      const cikKey = item.constituent.cik || item.constituent.symbol;
      if (seenCiks.has(cikKey)) continue;
      seenCiks.add(cikKey);
    }
    candidates.push(item);
    if (candidates.length >= 7) break;
  }

  const [benchmarkChart, etfCharts, etfSummaries, ...candidateCharts] = await Promise.all([
    fetchYahooChart('^GSPC', range),
    Promise.all(FEATURED_ETFS.map((e) => fetchYahooChart(e.symbol, range))),
    Promise.all(FEATURED_ETFS.map((e) => fetchNasdaqEtfSummary(e.symbol))),
    ...candidates.map((c) => fetchYahooChart(c.constituent.yahooSymbol, range)),
  ]);

  const etfs: StockQuote[] = FEATURED_ETFS.map((cfg, idx) => {
    const computed = computePriceFields(etfCharts[idx]);
    const summary = etfSummaries[idx];
    return {
      assetClass: 'etf',
      rank: null,
      symbol: cfg.symbol,
      yahooSymbol: cfg.symbol,
      name: cfg.name,
      sector: cfg.category,
      subIndustry: cfg.subCategory,
      headquarters: cfg.issuer,
      founded: '',
      exchange: computed.meta.fullExchangeName || computed.meta.exchangeName || 'US',
      price: computed.price,
      previousClose: computed.previousClose,
      dayChange: computed.dayChange,
      dayChangePercent: computed.dayChangePercent,
      rangeChange: computed.rangeChange,
      rangeChangePercent: computed.rangeChangePercent,
      marketCap: null,
      sp500Weight: null,
      expenseRatio: summary.expenseRatio ?? cfg.fallbackExpenseRatio,
      beta: summary.beta ?? null,
      open: computed.open,
      dayHigh: computed.dayHigh,
      dayLow: computed.dayLow,
      fiftyTwoWeekHigh: computed.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: computed.fiftyTwoWeekLow,
      volume: computed.volume,
      marketTime: computed.marketTime,
      series: computed.series,
    };
  });

  const enrichedEquities: StockQuote[] = candidates.map((cand, idx) => {
    const computed = computePriceFields(candidateCharts[idx], cand.screenerPrice);
    const ratio = cand.screenerPrice > 0 ? computed.price / cand.screenerPrice : 1;
    const liveMarketCap = Math.round(cand.screenerMarketCap * ratio);
    const sp500Weight =
      totalSp500MarketCap > 0
        ? Number(((liveMarketCap / totalSp500MarketCap) * 100).toFixed(2))
        : 0;

    return {
      assetClass: 'equity',
      rank: idx + 1,
      symbol: cand.constituent.symbol,
      yahooSymbol: cand.constituent.yahooSymbol,
      name: cand.constituent.security,
      sector: cand.constituent.sector,
      subIndustry: cand.constituent.subIndustry,
      headquarters: cand.constituent.headquarters,
      founded: cand.constituent.founded,
      exchange: computed.meta.fullExchangeName || computed.meta.exchangeName || 'US',
      price: computed.price,
      previousClose: computed.previousClose,
      dayChange: computed.dayChange,
      dayChangePercent: computed.dayChangePercent,
      rangeChange: computed.rangeChange,
      rangeChangePercent: computed.rangeChangePercent,
      marketCap: liveMarketCap,
      sp500Weight,
      open: computed.open,
      dayHigh: computed.dayHigh,
      dayLow: computed.dayLow,
      fiftyTwoWeekHigh: computed.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: computed.fiftyTwoWeekLow,
      volume: computed.volume || cand.screenerVolume,
      marketTime: computed.marketTime,
      series: computed.series,
    };
  });

  enrichedEquities.sort((a, b) => (b.marketCap ?? 0) - (a.marketCap ?? 0));
  const topStocks = enrichedEquities.slice(0, 5).map((stock, i) => ({
    ...stock,
    rank: i + 1,
  }));

  const top5CombinedMarketCap = topStocks.reduce(
    (sum, s) => sum + (s.marketCap ?? 0),
    0,
  );
  const top5CombinedWeight =
    totalSp500MarketCap > 0
      ? Number(((top5CombinedMarketCap / totalSp500MarketCap) * 100).toFixed(2))
      : 0;

  const top5WeightedChangePercent =
    top5CombinedMarketCap > 0
      ? Number(
          topStocks
            .reduce(
              (acc, s) =>
                acc +
                s.dayChangePercent * ((s.marketCap ?? 0) / top5CombinedMarketCap),
              0,
            )
            .toFixed(2),
        )
      : 0;

  // Sector breakdown for Top 5 S&P 500 stocks
  const sectorMap = new Map<
    string,
    { marketCap: number; count: number; weightedChangeSum: number }
  >();
  for (const s of topStocks) {
    const cap = s.marketCap ?? 0;
    const entry = sectorMap.get(s.sector) ?? {
      marketCap: 0,
      count: 0,
      weightedChangeSum: 0,
    };
    entry.marketCap += cap;
    entry.count += 1;
    entry.weightedChangeSum += s.dayChangePercent * cap;
    sectorMap.set(s.sector, entry);
  }

  const sectors: SectorSummary[] = Array.from(sectorMap.entries())
    .map(([sector, info]) => ({
      sector,
      marketCap: info.marketCap,
      shareOfTop5:
        top5CombinedMarketCap > 0
          ? Number(((info.marketCap / top5CombinedMarketCap) * 100).toFixed(1))
          : 0,
      sp500Weight:
        totalSp500MarketCap > 0
          ? Number(((info.marketCap / totalSp500MarketCap) * 100).toFixed(2))
          : 0,
      count: info.count,
      avgDayChangePercent:
        info.marketCap > 0
          ? Number((info.weightedChangeSum / info.marketCap).toFixed(2))
          : 0,
    }))
    .sort((a, b) => b.marketCap - a.marketCap);

  const bMeta = benchmarkChart.meta;
  const bSeries = extractSeries(benchmarkChart);
  const bPrice = Number((bMeta.regularMarketPrice ?? bSeries.at(-1)?.p ?? 0).toFixed(2));
  const bPrev = Number((bMeta.chartPreviousClose ?? bSeries[0]?.p ?? bPrice).toFixed(2));
  const bChangePct =
    typeof bMeta.regularMarketChangePercent === 'number'
      ? Number(bMeta.regularMarketChangePercent.toFixed(2))
      : bPrev > 0
        ? Number((((bPrice - bPrev) / bPrev) * 100).toFixed(2))
        : 0;
  const bDayPrev = bChangePct !== -100 ? bPrice / (1 + bChangePct / 100) : bPrice;

  const benchmark: IndexBenchmark = {
    symbol: 'SPX',
    name: 'S&P 500 Index',
    price: bPrice,
    previousClose: bPrev,
    change: Number((bPrice - bDayPrev).toFixed(2)),
    changePercent: bChangePct,
    dayHigh: Number((bMeta.regularMarketDayHigh ?? bPrice).toFixed(2)),
    dayLow: Number((bMeta.regularMarketDayLow ?? bPrice).toFixed(2)),
    fiftyTwoWeekHigh: Number((bMeta.fiftyTwoWeekHigh ?? bPrice).toFixed(2)),
    fiftyTwoWeekLow: Number((bMeta.fiftyTwoWeekLow ?? bPrice).toFixed(2)),
    marketTime: bMeta.regularMarketTime ?? Math.floor(now / 1000),
    series: bSeries,
  };

  const sessionInfo = getMarketSessionInfo(bMeta);

  const payload: MarketSnapshotResponse = {
    range,
    mode,
    fetchedAt: now,
    isMarketOpen: sessionInfo.isMarketOpen,
    sessionPhase: sessionInfo.sessionPhase,
    marketStatusLabel: sessionInfo.marketStatusLabel,
    totalSp500MarketCap,
    top5CombinedMarketCap,
    top5CombinedWeight,
    top5WeightedChangePercent,
    benchmark,
    etfs,
    topStocks,
    assets: [...etfs, ...topStocks],
    sectors,
  };

  // Use a short 3s cache when market is open so 5s polling gets fresh ticks without redundant upstream bursts
  const cacheTtlMs = sessionInfo.isMarketOpen ? 3 * 1000 : 20 * 1000;
  snapshotCache.set(cacheKey, { data: payload, expiresAt: now + cacheTtlMs });
  return payload;
}

async function createServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get('/api/market', async (req, res) => {
    const rawRange = String(req.query.range ?? '1d') as MarketRange;
    const range: MarketRange = rawRange in VALID_RANGES ? rawRange : '1d';
    const rawMode = String(req.query.mode ?? 'companies');
    const mode: RankingMode = rawMode === 'tickers' ? 'tickers' : 'companies';
    const forceRefresh = req.query.refresh === '1';

    try {
      res.setHeader('Cache-Control', 'no-store');
      const data = await buildMarketSnapshot(range, mode, forceRefresh);
      res.json(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to fetch live market data';
      console.error('[api/market] error:', message);
      res.status(502).json({ error: message });
    }
  });

  const distPath = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
