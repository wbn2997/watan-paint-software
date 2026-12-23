import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { PORTAL_ROLES, ROLES } from './auth/permissions.js';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import PortalLayout from './layouts/PortalLayout.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import CustomerDetailPage from './pages/admin/CustomerDetailPage.jsx';
import CustomersPage from './pages/admin/CustomersPage.jsx';
import StaffPage from './pages/admin/StaffPage.jsx';
import AuditTrailPage from './pages/audit/AuditTrailPage.jsx';
import BrandsPage from './pages/brands/BrandsPage.jsx';
import FormulaDetailPage from './pages/formulas/FormulaDetailPage.jsx';
import FormulaFormPage from './pages/formulas/FormulaFormPage.jsx';
import FormulaHistoryPage from './pages/formulas/FormulaHistoryPage.jsx';
import FormulasPage from './pages/formulas/FormulasPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import SalesDashboard from './pages/sales/SalesDashboard.jsx';
import TinterDetailPage from './pages/tinters/TinterDetailPage.jsx';
import TinterFormPage from './pages/tinters/TinterFormPage.jsx';
import TintersPage from './pages/tinters/TintersPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            element={
              <ProtectedRoute roles={PORTAL_ROLES}>
                <PortalLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/admin"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/accounts"
              element={
                <ProtectedRoute roles={[ROLES.ACCOUNTS]}>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sales"
              element={
                <ProtectedRoute roles={[ROLES.SALES]}>
                  <SalesDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/customers"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN, ROLES.ACCOUNTS]}>
                  <CustomersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/customers/pending"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN, ROLES.ACCOUNTS]}>
                  <CustomersPage pendingOnly />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/customers/:customerId"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN, ROLES.ACCOUNTS]}>
                  <CustomerDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/staff"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN, ROLES.ACCOUNTS]}>
                  <StaffPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sales/customers"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN, ROLES.ACCOUNTS]}>
                  <CustomersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sales/customers/:customerId"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN, ROLES.ACCOUNTS]}>
                  <CustomerDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/brands"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN, ROLES.ACCOUNTS]}>
                  <BrandsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tinters"
              element={
                <ProtectedRoute roles={PORTAL_ROLES}>
                  <TintersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tinters/new"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN]}>
                  <TinterFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tinters/:tinterId"
              element={
                <ProtectedRoute roles={PORTAL_ROLES}>
                  <TinterDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tinters/:tinterId/edit"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN]}>
                  <TinterFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/formulas"
              element={
                <ProtectedRoute roles={PORTAL_ROLES}>
                  <FormulasPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/formulas/new"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN]}>
                  <FormulaFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/formulas/:formulaId"
              element={
                <ProtectedRoute roles={PORTAL_ROLES}>
                  <FormulaDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/formulas/:formulaId/edit"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN]}>
                  <FormulaFormPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/formulas/:formulaId/history"
              element={
                <ProtectedRoute roles={PORTAL_ROLES}>
                  <FormulaHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/audit-trail"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN]}>
                  <AuditTrailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute roles={[ROLES.ADMIN]}>
                  <Navigate to="/audit-trail" replace />
                </ProtectedRoute>
              }
            />
          </Route>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
