import { useState } from 'react'

function SideMenu({ open, onClose, usuario, onLogout }) {
  const [helpOpen, setHelpOpen] = useState(false);

  function handleOpenHelp() {
    setHelpOpen(true);
  }

  function handleCloseHelp() {
    setHelpOpen(false);
  }

  return (
    <>
      <div className={`side-menu ${open ? 'open' : ''}`} aria-hidden={!open}>
        <div className="side-menu-header">
          <strong>Menu</strong>
          <button type="button" onClick={onClose} aria-label="Fechar menu">
            ×
          </button>
        </div>
        {usuario && (
          <p className="side-menu-user">
            {usuario.nome}
            <span>{usuario.email}</span>
          </p>
        )}
        <nav className="side-menu-list">
          <button type="button" onClick={handleOpenHelp}>
            ❓ Como usar o sistema
          </button>
          <button type="button" className="danger" onClick={onLogout}>
            🚪 Sair da conta
          </button>
        </nav>
      </div>

      {helpOpen && (
        <>
          <div className="modal-backdrop" onClick={handleCloseHelp} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
            <div className="modal-header">
              <h2 id="help-title">Como usar o Meu Comércio</h2>
              <button type="button" className="modal-close" onClick={handleCloseHelp} aria-label="Fechar">
                ×
              </button>
            </div>
            <ul className="help-list">
              <li>
                <strong>🏠 Início</strong>
                <p>Veja as vendas de hoje, os alertas de estoque baixo e use os botões grandes de atalho.</p>
              </li>
              <li>
                <strong>📦 Estoque</strong>
                <p>Cadastre produtos, registre entradas de mercadoria ou ajuste a quantidade após contar o estoque.</p>
              </li>
              <li>
                <strong>🛒 Caixa</strong>
                <p>Toque nos produtos (ou leia o código de barras) para montar o carrinho e clique em Confirmar venda.</p>
              </li>
              <li>
                <strong>📊 Relatórios</strong>
                <p>Acompanhe vendas, entradas, ajustes e o histórico completo por período.</p>
              </li>
            </ul>
            <button type="button" className="primary-button" onClick={handleCloseHelp}>
              Entendi
            </button>
          </div>
        </>
      )}
    </>
  );
}

export default SideMenu;
