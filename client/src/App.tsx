import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ScannerPage from './pages/ScannerPage';
import AdminDashboard from './pages/AdminDashboard';
import AssignmentsPage from './pages/admin/AssignmentsPage';
import CompartmentsPage from './pages/admin/CompartmentsPage';
import CctvEventsPage from './pages/admin/CctvEventsPage';
import NfcRegistryPage from './pages/admin/NfcRegistryPage';
import LogsPage from './pages/admin/LogsPage';
import AuditPage from './pages/admin/AuditPage';
import AdminLoginPage from './pages/admin/AdminLoginPage';
import ProtectedAdminRoute from './components/auth/ProtectedAdminRoute';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/inspect" replace />} />
        <Route path="/inspect" element={<ScannerPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin" element={<Navigate to="/admin/overview" replace />} />
        <Route path="/admin/overview" element={<ProtectedAdminRoute><AdminDashboard /></ProtectedAdminRoute>} />
        <Route path="/admin/patrol" element={<ProtectedAdminRoute><AssignmentsPage /></ProtectedAdminRoute>} />
        <Route path="/admin/compartments" element={<ProtectedAdminRoute><CompartmentsPage /></ProtectedAdminRoute>} />
        <Route path="/admin/cctv" element={<ProtectedAdminRoute><CctvEventsPage /></ProtectedAdminRoute>} />
        <Route path="/admin/officers" element={<ProtectedAdminRoute><NfcRegistryPage /></ProtectedAdminRoute>} />
        <Route path="/admin/logs" element={<ProtectedAdminRoute><LogsPage /></ProtectedAdminRoute>} />
        <Route path="/admin/audit" element={<ProtectedAdminRoute><AuditPage /></ProtectedAdminRoute>} />
      </Routes>
    </Router>
  );
}

export default App;
