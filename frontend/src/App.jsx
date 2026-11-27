import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './components/AppShell.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ATMAuthenticationPage from './pages/ATMAuthenticationPage.jsx';
import ATMMenuPage from './pages/ATMMenuPage.jsx';
import AddCardPage from './pages/AddCardPage.jsx';
import CardDetailsPage from './pages/CardDetailsPage.jsx';
import ChangePinPage from './pages/ChangePinPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import MobileVerificationPage from './pages/MobileVerificationPage.jsx';
import OtpVerificationPage from './pages/OtpVerificationPage.jsx';
import RegistrationPage from './pages/RegistrationPage.jsx';
import TransactionPage from './pages/TransactionPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegistrationPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="cards" element={<CardDetailsPage />} />
          <Route path="cards/add" element={<AddCardPage />} />
          <Route path="atm/verify-mobile" element={<MobileVerificationPage />} />
          <Route path="atm/verify-otp" element={<OtpVerificationPage />} />
          <Route path="atm/authenticate" element={<ATMAuthenticationPage />} />
          <Route element={<ProtectedRoute requireAtm />}>
            <Route path="atm" element={<ATMMenuPage />} />
            <Route path="atm/change-pin" element={<ChangePinPage />} />
            <Route path="atm/withdraw" element={<TransactionPage type="withdrawal" />} />
            <Route path="atm/deposit" element={<TransactionPage type="deposit" />} />
            <Route path="atm/history" element={<HistoryPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
