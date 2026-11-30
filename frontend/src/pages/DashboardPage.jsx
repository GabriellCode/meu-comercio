import { useCallback, useEffect, useState } from 'react'
import Card from '../components/Card'
import PagePane from './PagePane'
import { getRelatorioResumo } from '../services/api.js'

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function DashboardPage({ isActive = true, onNavigate }) {
  const [resumo, setResumo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadResumo = useCallback(async () => {
    setError(null);

    try {
      const response = await getRelatorioResumo();
      setResumo(response.dados);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isActive) return;

    let cancelled = false;
    getRelatorioResumo()
      .then((response) => {
        if (!cancelled) {
          setResumo(response.dados);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isActive]);

  return (
    <PagePane>
      <section aria-label="Ações rápidas">
        <h2 className="section-title">O que deseja fazer?</h2>
        <div className="quick-actions-grid">
          <button
            type="button"
            className="quick-action-btn primary"
            onClick={() => onNavigate?.('caixa')}
          >
            <span className="quick-action-icon" aria-hidden="true">🛒</span>
            <span>Fazer venda</span>
          </button>
          <button
            type="button"
            className="quick-action-btn"
            onClick={() => onNavigate?.('estoque', { type: 'novo' })}
          >
            <span className="quick-action-icon" aria-hidden="true">➕</span>
            <span>Novo produto</span>
          </button>
          <button
            type="button"
            className="quick-action-btn"
            onClick={() => onNavigate?.('estoque', { type: 'entrada' })}
          >
            <span className="quick-action-icon" aria-hidden="true">📥</span>
            <span>Registrar entrada</span>
          </button>
          <button
            type="button"
            className="quick-action-btn"
            onClick={() => onNavigate?.('relatorios')}
          >
            <span className="quick-action-icon" aria-hidden="true">📊</span>
            <span>Ver relatórios</span>
          </button>
        </div>
      </section>

      {loading && <p className="status-message">Carregando painel...</p>}
      {error && (
        <div className="error-box" role="alert">
          <p className="error-message">Erro: {error}</p>
          <button type="button" className="secondary-button" onClick={loadResumo}>
            Tentar novamente
          </button>
        </div>
      )}

      {!loading && !error && resumo && (
        <>
          <h2 className="section-title">Resumo de hoje</h2>
          <div className="dashboard-grid">
            <Card
              title="Vendas hoje"
              subtitle={formatCurrency(resumo.vendasHoje.total)}
              description={`${resumo.vendasHoje.quantidade} venda(s) registrada(s)`}
              imageLabel="R$"
              imageTone="success"
            />
            <Card
              title="Vendas no mês"
              subtitle={formatCurrency(resumo.vendasMes.total)}
              description={`${resumo.vendasMes.quantidade} venda(s) no mês atual`}
              imageLabel="MÊS"
            />
            <Card
              title="Entradas hoje"
              subtitle={formatCurrency(resumo.entradasHoje?.total || 0)}
              description={`${resumo.entradasHoje?.quantidade || 0} reposição(ões) hoje`}
              imageLabel="ENT"
            />
            <Card
              title="Estoque atual"
              subtitle={`${resumo.totalProdutos} produto(s)`}
              description={
                resumo.totalUnidadesEstoque !== undefined
                  ? `${resumo.totalUnidadesEstoque} unid. · Valor: ${formatCurrency(resumo.valorTotalEstoque)}`
                  : 'Total de itens cadastrados'
              }
              imageLabel="📦"
            />
          </div>

          <h2 className="section-title">
            Alertas de estoque baixo ({resumo.produtosEstoqueBaixo.length})
          </h2>

          {resumo.produtosEstoqueBaixo.length > 0 ? (
            <div className="cards-stack">
              {resumo.produtosEstoqueBaixo.map((produto) => (
                <Card
                  key={produto.id}
                  title={produto.nome}
                  value={produto.quantidadeAtual === 0 ? 'Sem estoque' : `${produto.quantidadeAtual} unid.`}
                  valueTone={produto.quantidadeAtual === 0 ? 'danger' : 'warning'}
                  description={`Abaixo do mínimo de ${resumo.estoqueBaixoLimite} unidades`}
                  imageLabel="!"
                  imageTone={produto.quantidadeAtual === 0 ? 'danger' : 'warning'}
                  actions={
                    <button
                      type="button"
                      className="action-pill primary"
                      onClick={() => onNavigate?.('estoque', { type: 'entrada', produtoId: produto.id })}
                    >
                      + Repor estoque
                    </button>
                  }
                />
              ))}
            </div>
          ) : (
            <p className="success-message">Tudo certo! Nenhum produto com estoque baixo.</p>
          )}
        </>
      )}
    </PagePane>
  );
}

export default DashboardPage;
