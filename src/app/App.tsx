import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { DashboardPage } from '../pages/DashboardPage';
import { LivePositionsPage } from '../pages/LivePositionsPage';
import { SettingsPage } from '../pages/SettingsPage';
import { TradeLedgerPage } from '../pages/TradeLedgerPage';
import { TradeDetailsPage } from '../pages/TradeDetailsPage';
import { AnalyticsPage } from '../pages/AnalyticsPage';
import { BacktestPage } from '../pages/BacktestPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="positions" element={<LivePositionsPage />} />
          <Route path="ledger" element={<TradeLedgerPage />} />
          <Route path="trades/:tradeId" element={<TradeDetailsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="backtest" element={<BacktestPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
