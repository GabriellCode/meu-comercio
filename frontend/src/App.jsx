import { useCallback, useEffect, useState } from 'react'
import './styles/App.css'
import SideMenu from './components/SideMenu'
import DashboardPage from './pages/DashboardPage'
import EstoquePage from './pages/EstoquePage'
import CaixaPage from './pages/CaixaPage'
import RelatoriosPage from './pages/RelatoriosPage'
import LoginPage from './pages/LoginPage'
import { validateSession } from './services/api.js'
import { clearStoredCarrinho } from './utils/cartStorage.js'

function App() {
  const [activePage, setActivePage] = useState('dashboard');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [estoqueAction, setEstoqueAction] = useState(null);
  const [cartCount, setCartCount] = useState(0);
  const [usuario, setUsuario] = useState(() => {
    const stored = localStorage.getItem('authUser');
    return stored ? JSON.parse(stored) : null;
  });
  const [authChecking, setAuthChecking] = useState(() => Boolean(localStorage.getItem('authToken')));

  useEffect(() => {
    function handleAuthLogout() {
      clearStoredCarrinho();
      setCartCount(0);
      setUsuario(null);
    }

    window.addEventListener('auth:logout', handleAuthLogout);
    return () => window.removeEventListener('auth:logout', handleAuthLogout);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (!token) {
      return;
    }

    validateSession()
      .then((response) => {
        if (response?.usuario) {
          setUsuario(response.usuario);
          localStorage.setItem('authUser', JSON.stringify(response.usuario));
        }
      })
      .catch(() => {
        localStorage.removeItem('authToken');
        localStorage.removeItem('authUser');
        setUsuario(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const pages = [
    { id: 'dashboard', label: 'Início', title: 'Painel inicial', icon: '🏠' },
    { id: 'estoque', label: 'Estoque', title: 'Estoque', icon: '📦' },
    { id: 'caixa', label: 'Caixa', title: 'Caixa / Vendas', icon: '🛒' },
    { id: 'relatorios', label: 'Relatórios', title: 'Relatórios', icon: '📊' },
  ];

  const handleNavigate = useCallback((pageId, action = null) => {
    setActivePage(pageId);
    if (pageId === 'estoque' && action) {
      setEstoqueAction({ ...action, ts: Date.now() });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearEstoqueAction = useCallback(() => {
    setEstoqueAction(null);
  }, []);

  function handleLogout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('authUser');
    clearStoredCarrinho();
    setCartCount(0);
    setUsuario(null);
    setSettingsOpen(false);
  }

  if (authChecking) {
    return (
      <div className="login-page">
        <p className="status-message">Verificando sessão...</p>
      </div>
    );
  }

  if (!usuario) {
    return <LoginPage onLoginSuccess={setUsuario} />;
  }

  const currentPage = pages.find((page) => page.id === activePage) || pages[0];

  return (
    <div className="app-shell">
      <main className="page-content">
        <header className="page-header">
          <div>
            <p className="page-badge">{currentPage.title}</p>
            <h1>Meu Comércio</h1>
          </div>
          <button
            type="button"
            className="menu-button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Abrir menu e ajuda"
          >
            <span aria-hidden="true">☰</span>
            <span className="menu-button-label">Menu</span>
          </button>
        </header>

        <div hidden={activePage !== 'dashboard'}>
          <DashboardPage
            isActive={activePage === 'dashboard'}
            onNavigate={handleNavigate}
          />
        </div>

        <div hidden={activePage !== 'estoque'}>
          <EstoquePage
            isActive={activePage === 'estoque'}
            pendingAction={estoqueAction}
            onConsumeAction={clearEstoqueAction}
          />
        </div>

        <div hidden={activePage !== 'caixa'}>
          <CaixaPage
            isActive={activePage === 'caixa'}
            onCartCountChange={setCartCount}
          />
        </div>

        <div hidden={activePage !== 'relatorios'}>
          <RelatoriosPage isActive={activePage === 'relatorios'} />
        </div>
      </main>

      <nav className="bottom-nav" aria-label="Navegação principal">
        {pages.map((page) => (
          <button
            key={page.id}
            type="button"
            className={`nav-button ${activePage === page.id ? 'active' : ''}`}
            onClick={() => handleNavigate(page.id)}
            aria-current={activePage === page.id ? 'page' : undefined}
          >
            <span className="nav-icon-wrap" aria-hidden="true">
              <span className="nav-icon">{page.icon}</span>
              {page.id === 'caixa' && cartCount > 0 && (
                <span className="nav-badge">{cartCount}</span>
              )}
            </span>
            <span className="nav-label">{page.label}</span>
          </button>
        ))}
      </nav>

      <SideMenu
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        usuario={usuario}
        onLogout={handleLogout}
      />
      {settingsOpen && <div className="side-menu-backdrop" onClick={() => setSettingsOpen(false)} />}
    </div>
  );
}

export default App
