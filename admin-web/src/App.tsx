import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { CommandMapPage } from './pages/CommandMapPage';
import { LoginPage } from './pages/LoginPage';

function AdminRouter() {
  const { session } = useAuth();
  return session ? <CommandMapPage /> : <LoginPage />;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AdminRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}
