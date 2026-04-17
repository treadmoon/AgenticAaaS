import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, UserRole } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/Login';
import { ActorsPage } from './pages/actors/ActorsPage';
import { PositionsPage } from './pages/positions/PositionsPage';
import { NodesPage } from './pages/nodes/NodesPage';
import { IntentsPage } from './pages/intents/IntentsPage';
import { NewIntentPage } from './pages/intents/NewIntentPage';
import { HomeContent } from './components/HomeContent';
import { DashboardPage } from './pages/admin/dashboard/DashboardPage';
import { AdminEmployeesPage } from './pages/admin/employees/AdminEmployeesPage';
import { KnowledgePage } from './pages/admin/knowledge/KnowledgePage';
import { OrgPage } from './pages/admin/org/OrgPage';
import { ApprovalsPage } from './pages/approvals/ApprovalsPage';

interface ProtectedRouteProps {
  children: React.ReactNode;
  permission?: string;
  roles?: UserRole[];
}

function ProtectedRoute({ children, permission, roles }: ProtectedRouteProps) {
  const { user, isLoading, hasPermission, hasRole } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="text-slate-500">Loading...</div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Check role restrictions
  if (roles && roles.length > 0) {
    if (!hasRole(...roles)) {
      return <Navigate to="/" replace />;
    }
  }

  // Check permission requirements
  if (permission && !hasPermission(permission)) {
    return <Navigate to="/" replace />;
  }

  return <Layout>{children}</Layout>;
}

function HomePage() {
  const { user } = useAuth();
  return <HomeContent user={user} />;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <HomePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/actors"
            element={
              <ProtectedRoute permission="VIEW_ACTORS">
                <ActorsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/positions"
            element={
              <ProtectedRoute permission="VIEW_POSITIONS">
                <PositionsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/nodes"
            element={
              <ProtectedRoute permission="VIEW_NODES">
                <NodesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/intents"
            element={
              <ProtectedRoute permission="VIEW_INTENTS">
                <IntentsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/intents/new"
            element={
              <ProtectedRoute permission="CREATE_INTENT">
                <NewIntentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute roles={['ADMIN', 'HR']}>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/employees"
            element={
              <ProtectedRoute permission="VIEW_ACTORS">
                <AdminEmployeesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/approvals"
            element={
              <ProtectedRoute permission="VIEW_APPROVALS">
                <ApprovalsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/knowledge"
            element={
              <ProtectedRoute permission="VIEW_KNOWLEDGE">
                <KnowledgePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/org"
            element={
              <ProtectedRoute permission="VIEW_ORG">
                <OrgPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
