export type MarketRange = '1d' | '5d' | '1mo' | '3mo' | '1y';
export type RankingMode = 'companies' | 'tickers';
export type AssetClass = 'etf' | 'equity';

export interface PricePoint {
  t: number; // Unix timestamp in seconds
  p: number; // Price in USD
}

export interface StockQuote {
  assetClass: AssetClass;
  rank: number | null; // 1..5 for Top 5 S&P 500 stocks, null for ETFs
  symbol: string;
  yahooSymbol: string;
  name: string;
  sector: string; // GICS sector for equities, or ETF category for ETFs
  subIndustry: string;
  headquarters: string;
  founded: string;
  exchange: string;
  price: number;
  previousClose: number;
  dayChange: number;
  dayChangePercent: number;
  rangeChange: number;
  rangeChangePercent: number;
  marketCap: number | null;
  sp500Weight: number | null;
  expenseRatio?: string;
  beta?: number | null;
  open: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  volume: number;
  marketTime: number;
  series: PricePoint[];
}

export interface IndexBenchmark {
  symbol: string;
  name: string;
  price: number;
  previousClose: number;
  change: number;
  changePercent: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  marketTime: number;
  series: PricePoint[];
}

export interface SectorSummary {
  sector: string;
  marketCap: number;
  shareOfTop5: number;
  sp500Weight: number;
  count: number;
  avgDayChangePercent: number;
}

export type SessionPhase = 'regular' | 'pre' | 'post' | 'closed';

export interface MarketSnapshotResponse {
  range: MarketRange;
  mode: RankingMode;
  fetchedAt: number;
  isMarketOpen: boolean;
  sessionPhase: SessionPhase;
  marketStatusLabel: string;
  totalSp500MarketCap: number;
  top5CombinedMarketCap: number;
  top5CombinedWeight: number;
  top5WeightedChangePercent: number;
  benchmark: IndexBenchmark;
  etfs: StockQuote[];
  topStocks: StockQuote[];
  assets: StockQuote[]; // Combined ordered list: VOO, QQQ, FBTC + Top 5 S&P 500 stocks
  sectors: SectorSummary[];
}
