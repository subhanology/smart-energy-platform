import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastProvider } from './components/Toast';
import { AuthProvider } from './features/auth/AuthContext';
import { API_URL } from './lib/config';
import { configureHttp } from './lib/http';
import './styles/tokens.css';
import './styles/layout.css';
import './styles/components.css';

configureHttp({ baseUrl: API_URL });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  </StrictMode>,
);
