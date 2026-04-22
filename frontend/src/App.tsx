import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { NavLayout } from './components/NavLayout';
import { ImportPage } from './pages/ImportPage';
import { DealsExplorerPage } from './pages/DealsExplorerPage';
import { MarketSummaryPage } from './pages/MarketSummaryPage';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<NavLayout />}>
          <Route index element={<ImportPage />} />
          <Route path="deals" element={<DealsExplorerPage />} />
          <Route path="market" element={<MarketSummaryPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
