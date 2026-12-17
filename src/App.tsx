import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SiteProvider } from './context/SiteContext';
import AppShell from './components/AppShell';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import EntriesPage from './pages/EntriesPage';

function ProtectedLayout() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <AppShell /> : <Navigate to="/login" replace />;
}

function AppRoutes() {
  return <Routes>
    <Route path="/login" element={<LoginPage/>}/>
    <Route element={<ProtectedLayout/>}>
      <Route path="/" element={<Navigate to="/overview" replace/>}/>
      <Route path="/overview" element={<DashboardPage/>}/>
      <Route path="/entries" element={<EntriesPage/>}/>
    </Route>
    <Route path="*" element={<Navigate to="/overview" replace/>}/>
  </Routes>;
}

export default function App() {
  return <AuthProvider><SiteProvider><AppRoutes/></SiteProvider></AuthProvider>;
}
