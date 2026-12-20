import {
  AllocationPreview,
  DashboardSummaryDTO,
  ExitReason,
  IndexSymbol,
  LivePositionDTO,
  OptionType,
  SizingMode,
  StrategySettingsDTO,
  TradeChartData,
  TradeLedgerRow,
} from '../shared/types';

const API_BASE =
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_BASE || '/api';

// Client-side cache for historical trade 1-minute candle charts
const chartCache = new Map<string, TradeChartData>();

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
    ...init,
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return body as T;
}

export const api = {
  getDashboard: () => request<DashboardSummaryDTO>('/dashboard/summary'),

  getTradeCalendar: (month?: string) =>
    request<{
      month: string;
      totalRealTrades: number;
      days: Array<{
        date: string;
        tradesCount: number;
        wins: number;
        losses: number;
        netPnl: number;
        grossPnl: number;
        totalCharges: number;
        trades: TradeLedgerRow[];
      }>;
    }>(`/dashboard/trade-calendar${month ? `?month=${encodeURIComponent(month)}` : ''}`),

  getPlaybook: () =>
    request<{
      name: string;
      rules: Array<{ number: number; title: string; description: string }>;
      skippedDays: Record<IndexSymbol, Array<{ d: string; why: string }>>;
    }>('/strategy/playbook'),

  getSettings: () =>
    request<{
      settings: StrategySettingsDTO;
      preview: AllocationPreview;
      liveEligibility: {
        eligible: boolean;
        checks: Array<{ key: string; label: string; passed: boolean; message: string }>;
      };
      versions: Array<{ id: string; version: number; snapshot: StrategySettingsDTO; savedAt: string }>;
      instruments: {
        synced: boolean;
        lastSyncedUtc: string | null;
        totalContracts: number;
        NIFTY: {
          exchange: string;
          lotSize: number;
          strikeStep: number;
          availableExpiries: string[];
          selectedExpiry: string | null;
          selectedStrike: number | null;
          selectedOptionType: OptionType | null;
          contractSymbol: string | null;
        };
        SENSEX: {
          exchange: string;
          lotSize: number;
          strikeStep: number;
          availableExpiries: string[];
          selectedExpiry: string | null;
          selectedStrike: number | null;
          selectedOptionType: OptionType | null;
          contractSymbol: string | null;
        };
      };
    }>('/settings'),

  previewSettings: (payload: {
    totalCapital: number;
    startingCapital?: number;
    niftyAllocationPct: number;
    sensexAllocationPct: number;
    sensex0920AllocationPct?: number;
    sizingMode: SizingMode;
    niftyEnabled?: boolean;
    sensexEnabled?: boolean;
    sensex0920Enabled?: boolean;
  }) =>
    request<{ preview: AllocationPreview }>('/settings/preview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  saveSettings: (payload: Record<string, unknown>) =>
    request<{ settings: StrategySettingsDTO; preview: AllocationPreview; version: number }>(
      '/settings',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  syncInstruments: () =>
    request<{ syncedAt: string; totalContracts: number }>('/instruments/sync', {
      method: 'POST',
    }),

  getPositions: () =>
    request<{
      openPositions: LivePositionDTO[];
      recentOrders: Array<{
        id: string;
        brokerOrderId: string | null;
        index: IndexSymbol;
        contractSymbol: string;
        side: 'BUY' | 'SELL';
        quantity: number;
        filledQuantity: number;
        averagePrice: number | null;
        status: string;
        mode: string;
        reason: string | null;
        createdAt: string;
      }>;
      stopLossEvents: Array<{
        id: string;
        positionId: string;
        eventType: string;
        triggerPremium: number;
        observedPremium: number;
        eventTimeIst: string;
        occurredAtUtc: string;
        notes: string | null;
      }>;
    }>('/positions'),

  triggerPaperEntry: (payload: {
    index: IndexSymbol;
    tradingDate: string;
    open0915: number;
    close1519: number;
    optionPremium: number;
  }) =>
    request<{ executed: boolean; reason: string }>('/execution/paper-entry', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  triggerPaperExitTick: (payload: {
    positionId: string;
    currentDate: string;
    currentTimeIst: string;
    currentPremium: number;
    isOpeningTickAt0915: boolean;
  }) =>
    request<{ exited: boolean; eventType: string; exitReason: ExitReason | null }>(
      '/execution/paper-exit-tick',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  reconcileBroker: () =>
    request<{ reconciled: boolean; mismatches: Array<Record<string, unknown>> }>(
      '/execution/reconcile',
      { method: 'POST' }
    ),

  getTrades: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    }
    return request<{
      items: TradeLedgerRow[];
      pagination: { page: number; pageSize: number; total: number; totalPages: number };
      summary: {
        totalTrades: number;
        winningTrades: number;
        losingTrades: number;
        totalGrossPnl: number;
        totalCharges: number;
        totalNetPnl: number;
      };
    }>(`/trades?${qs.toString()}`);
  },

  getTradeDetails: (tradeId: string) =>
    request<{
      trade: TradeLedgerRow;
      chart: TradeChartData | null;
      orders: Array<Record<string, unknown>>;
    }>(`/trades/${encodeURIComponent(tradeId)}`),

  getTradeChart: async (tradeId: string): Promise<TradeChartData> => {
    const cached = chartCache.get(tradeId);
    if (cached) return cached;
    const data = await request<TradeChartData>(`/trades/${encodeURIComponent(tradeId)}/chart`);
    chartCache.set(tradeId, data);
    return data;
  },

  clearChartCache: () => chartCache.clear(),

  getAnalytics: (params?: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== '') qs.set(k, String(v));
      }
    }
    return request<AnalyticsResponse>(`/analytics?${qs.toString()}`);
  },

  runBacktest: (payload: {
    name?: string;
    startingCapital: number;
    sizingMode: SizingMode;
    niftyAllocationPct: number;
    sensexAllocationPct: number;
    indexFilter: 'BOTH' | 'NIFTY' | 'SENSEX';
    startDate?: string;
    endDate?: string;
    saveSession?: boolean;
  }) =>
    request<{
      session: BacktestSessionItem | null;
      executionAssumption: string;
      analytics: AnalyticsResponse;
      trades: TradeLedgerRow[];
    }>('/backtest/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBacktestSessions: () =>
    request<{ sessions: BacktestSessionItem[] }>('/backtest/sessions'),

  // Zebu MYNT (QuickAuth + NorenWSTP) & Live Market Candles
  getZebuStatus: () =>
    request<{
      connected: boolean;
      wsConnected: boolean;
      clientId: string | null;
      vendorCode: string | null;
      expiresAtUtc: string | null;
      lastLoginAtUtc: string | null;
      availableMargin: number | null;
      cash: number | null;
      lastError: string | null;
    }>('/broker/zebu/status'),

  connectZebu: (payload: {
    clientId: string;
    password: string;
    totpOrSecret: string;
    vendorCode: string;
    apiSecret: string;
  }) =>
    request<{
      connected: boolean;
      uid: string;
      expiresAtUtc: string;
      availableMargin: number | null;
    }>('/broker/zebu/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  disconnectZebu: () =>
    request<{ connected: boolean }>('/broker/zebu/disconnect', {
      method: 'POST',
    }),

  getZebuLimits: () =>
    request<{
      cash: number;
      payin: number;
      brkcollamt: number;
      marginused: number;
      availableMargin: number;
    }>('/broker/zebu/limits'),

  getLiveCandles: (index: IndexSymbol) =>
    request<{
      index: IndexSymbol;
      token: string;
      sessionDate: string;
      isLiveFeed: boolean;
      ltp: number | null;
      official0915Open: number | null;
      candles: Array<{ time: number; open: number; high: number; low: number; close: number }>;
    }>(`/market/live-candles?index=${index}`),

  getOvernightSensex0920State: () =>
    request<OvernightSensex0920BrokerState>('/strategies/overnight-sensex-0920/state'),

  connectOvernightSensex0920Account: (payload: {
    user_id: string;
    password: string;
    factor2?: string;
    totp_secret?: string;
    vendor_code: string;
    api_secret: string;
    imei?: string;
  }) =>
    request<OvernightSensex0920BrokerState>('/strategies/overnight-sensex-0920/account/connect', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  disconnectOvernightSensex0920Account: () =>
    request<OvernightSensex0920BrokerState>('/strategies/overnight-sensex-0920/account/disconnect', {
      method: 'POST',
    }),

  getOvernightSensex0920Limits: () =>
    request<{
      cash: number;
      payin: number;
      brkcollamt: number;
      marginused: number;
      availableMargin: number;
    }>('/strategies/overnight-sensex-0920/limits'),

  saveOvernightSensex0920Config: (payload: {
    allocation_pct: number;
    sizing_mode: SizingMode;
    starting_capital: number;
    enabled: boolean;
  }) =>
    request<OvernightSensex0920BrokerState>('/strategies/overnight-sensex-0920/config', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export interface OvernightSensex0920BrokerState {
  strategy: 'OVERNIGHT_SENSEX_0920';
  broker_connected: boolean;
  broker_user_id_masked: string | null;
  expires_at: string | null;
  available_margin: number | null;
  enabled: boolean;
  allocation_pct: number;
  sizing_mode: SizingMode;
  starting_capital: number;
  last_error: string | null;
}

export interface AnalyticsResponse {
  overall: {
    startingCapital: number;
    finalCapital: number;
    totalNetPnl: number;
    totalReturnPct: number;
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRatePct: number;
    tradingDays: number;
    winningDays: number;
    losingDays: number;
    maxDrawdownPct: number;
    maxDrawdownRs: number;
    lowestCapital: number;
    longestWinningStreak: number;
    longestLosingStreak: number;
    niftyNetPnl: number;
    sensexNetPnl: number;
  };
  profitByIndexMonthSold: Array<{
    monthSold: string;
    niftyPnl: number;
    sensexPnl: number;
    totalPnl: number;
  }>;
  positionSizeComparison: Array<{
    combinedPct: number;
    perIndexPct: number;
    finalCapital: number;
    totalReturnPct: number;
    maxDrawdownPct: number;
  }>;
  consistency: {
    profitDays: number;
    lossDays: number;
    lossByExitReason: Record<ExitReason, { count: number; totalPnl: number }>;
    lossDistribution: Array<{ bucket: string; count: number }>;
    averageLoss: number;
    biggestLoss: number;
    longestWinStreak: number;
    longestLossStreak: number;
    profitableMonths: number;
    totalMonths: number;
  };
  equityCurve: Array<{
    date: string;
    dayPnl: number;
    closingCapital: number;
    startingCapital: number;
    drawdownPct: number;
  }>;
  monthlyReport: Array<{
    monthSold: string;
    trades: number;
    winningTrades: number;
    niftyPnl: number;
    sensexPnl: number;
    totalPnl: number;
    startingCapital: number;
    endingCapital: number;
    monthlyReturnPct: number;
  }>;
  skippedDays: Record<IndexSymbol, Array<{ d: string; why: string }>>;
}

export interface BacktestSessionItem {
  id: string;
  name: string;
  startingCapital: number;
  sizingMode: SizingMode;
  niftyAllocationPct: number;
  sensexAllocationPct: number;
  indexFilter: 'BOTH' | 'NIFTY' | 'SENSEX';
  startDate: string | null;
  endDate: string | null;
  finalCapital: number;
  totalReturnPct: number;
  maxDrawdownPct: number;
  totalTrades: number;
  winRatePct: number;
  createdAt: string;
}
