import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, getDefaultRouteForRole, useAuth } from './auth/AuthContext';
import { ProtectedRoute } from './auth/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { MyTicketsPage } from './pages/MyTicketsPage';
import { RegisterPage } from './pages/RegisterPage';
import { ReviewQueuePage } from './pages/ReviewQueuePage';
import { SubmitTicketPage } from './pages/SubmitTicketPage';
import { TicketsWorkspacePage } from './pages/TicketsWorkspacePage';
import { UsersPage } from './pages/UsersPage';

function RootRedirect() {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Navigate to={getDefaultRouteForRole(user.role)} replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<RootRedirect />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          <Route
            path="/submit"
            element={
              <ProtectedRoute allowedRoles={['user', 'agent', 'admin']}>
                <SubmitTicketPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-tickets"
            element={
              <ProtectedRoute allowedRoles={['user', 'agent', 'admin']}>
                <MyTicketsPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/review"
            element={
              <ProtectedRoute allowedRoles={['agent', 'admin']}>
                <ReviewQueuePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/tickets"
            element={
              <ProtectedRoute allowedRoles={['agent', 'admin']}>
                <TicketsWorkspacePage mode="all" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/assigned"
            element={
              <ProtectedRoute allowedRoles={['agent', 'admin']}>
                <TicketsWorkspacePage mode="assigned" />
              </ProtectedRoute>
            }
          />

          <Route
            path="/users"
            element={
              <ProtectedRoute allowedRoles={['agent', 'admin']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['agent', 'admin']}>
                <UsersPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<RootRedirect />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
