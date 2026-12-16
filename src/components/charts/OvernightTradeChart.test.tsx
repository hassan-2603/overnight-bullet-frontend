import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OvernightTradeChart } from './OvernightTradeChart';
import { IndexCandlePoint, TradeChartData } from '../../shared/types';

function makeCandles(count: number, basePrice: number): IndexCandlePoint[] {
  return Array.from({ length: count }, (_, i) => {
    const totalMin = 555 + i;
    const hh = String(Math.floor(totalMin / 60)).padStart(2, '0');
    const mm = String(totalMin % 60).padStart(2, '0');
    const open = basePrice + i * 0.2;
    const close = open + (i % 2 === 0 ? 3.5 : -2.1);
    return {
      minuteIndex: i,
      timeIst: `${hh}:${mm}`,
      timestampUtc: '2026-12-16T03:45:00.000Z',
      open,
      high: Math.max(open, close) + 2,
      low: Math.min(open, close) - 2,
      close,
    };
  });
}

const sampleChartData: TradeChartData = {
  tradeId: 'NIFTY-2026-12-16-26000CE',
  index: 'NIFTY',
  entryDate: '2026-12-16',
  exitDate: '2026-12-17',
  optionContract: 'NIFTY 26000 CE',
  optionType: 'CE',
  strike: 26000,
  expiry: '2026-12-22',
  entryTimeIst: '15:20',
  exitTimeIst: '09:16',
  entryPremium: 200,
  stopLossPremium: 140,
  stopLossPct: 30,
  exitPremium: 170,
  exitReason: 'LOSS',
  points: -30,
  dayOpenIndex: 25950,
  signalSpotIndex: 26020,
  entrySession: {
    date: '2026-12-16',
    source: 'fyers',
    complete: true,
    candles: makeCandles(375, 25950),
  },
  exitSession: {
    date: '2026-12-17',
    source: 'fyers',
    complete: true,
    candles: makeCandles(46, 25990),
  },
  dataWarning: null,
};

describe('OvernightTradeChart — Mandatory Chart Tests (26-30)', () => {
  it('26-28. Renders NIFTY two-session chart, session dates, BUY/SELL markers, and option SL header', () => {
    render(<OvernightTradeChart data={sampleChartData} />);

    expect(screen.getByText(/NIFTY \| 2026-12-16 → 2026-12-17/)).toBeInTheDocument();
    expect(screen.getByText(/Session 1: 2026-12-16 \(NIFTY\)/)).toBeInTheDocument();
    expect(screen.getByText(/Session 2: 2026-12-17 \(to 10:00\)/)).toBeInTheDocument();
    expect(screen.getByText(/BUY CE 15:20/)).toBeInTheDocument();
    expect(screen.getByText(/SELL 09:16/)).toBeInTheDocument();
    expect(screen.getAllByText(/₹140\.00/).length).toBeGreaterThanOrEqual(1);
  });

  it('29. Displays accurate candle OHLC tooltip on pointer hover', () => {
    const { container } = render(<OvernightTradeChart data={sampleChartData} />);
    const svg = container.querySelector('svg')!;
    svg.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 960, bottom: 360, width: 960, height: 360, x: 0, y: 0, toJSON: () => {} });
    const hoverLayer = screen.getByTestId('chart-hover-layer');

    const evt = new MouseEvent('pointermove', { bubbles: true, clientX: 200, clientY: 120 });
    fireEvent(hoverLayer, evt);
    const tooltip = screen.getByTestId('chart-tooltip');
    expect(tooltip).toBeInTheDocument();
    expect(tooltip).toHaveTextContent('Open');
    expect(tooltip).toHaveTextContent('High');
    expect(tooltip).toHaveTextContent('Low');
    expect(tooltip).toHaveTextContent('Close');
  });

  it('30. Shows informative unavailable notice when historical candles are missing (never fabricated)', () => {
    const missingData: TradeChartData = {
      ...sampleChartData,
      entrySession: { date: '2026-12-16', source: null, complete: false, candles: [] },
      exitSession: { date: '2026-12-17', source: null, complete: false, candles: [] },
      dataWarning: 'Historical 1-minute NIFTY index candles are unavailable. No fabricated candles are shown.',
    };
    render(<OvernightTradeChart data={missingData} />);
    expect(screen.getByText(/Historical 1-Minute Index Candles Unavailable/i)).toBeInTheDocument();
    expect(screen.queryByTestId('chart-hover-layer')).not.toBeInTheDocument();
  });
});
