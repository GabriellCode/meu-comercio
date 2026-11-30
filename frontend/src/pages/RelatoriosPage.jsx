import { useEffect, useMemo, useState } from 'react'
import Card from '../components/Card'
import PagePane from './PagePane'
import { getMovimentacoes, getProdutos, getRelatorioResumo } from '../services/api.js'

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function calcularTotalMovimentacao(movimentacao) {
  return movimentacao.itens.reduce(
    (total, item) => total + item.quantidade * item.precoUnitario,
    0,
  );
}

function RelatoriosPage({ isActive = true }) {
  const [resumo, setResumo] = useState(null);
  const [movimentacoes, setMovimentacoes] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filtroTipo, setFiltroTipo] = useState('TODOS');
  const [filtroPeriodo, setFiltroPeriodo] = useState('MES');

  useEffect(() => {
    if (!isActive) return;

    let cancelled = false;
    Promise.all([getRelatorioResumo(), getMovimentacoes(), getProdutos()])
      .then(([resumoResponse, movimentacoesResponse, produtosResponse]) => {
        if (!cancelled) {
          setResumo(resumoResponse.dados);
          setMovimentacoes(movimentacoesResponse.dados || []);
          setProdutos(produtosResponse.dados || []);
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

  const produtosPorId = useMemo(() => {
    const mapa = new Map();
    for (const produto of produtos) {
      mapa.set(produto.id, produto);
    }
    return mapa;
  }, [produtos]);

  const movimentacoesFiltradas = useMemo(() => {
    const hoje = new Date();

    return [...movimentacoes]
      .filter((mov) => {
        if (filtroTipo !== 'TODOS' && mov.tipo !== filtroTipo) return false;
        if (filtroPeriodo === 'TUDO') return true;

        const dataMov = new Date(mov.dataHora);
        if (filtroPeriodo === 'HOJE') {
          return (
            dataMov.getFullYear() === hoje.getFullYear() &&
            dataMov.getMonth() === hoje.getMonth() &&
            dataMov.getDate() === hoje.getDate()
          );
        }

        return (
          dataMov.getFullYear() === hoje.getFullYear() &&
          dataMov.getMonth() === hoje.getMonth()
        );
      })
      .sort((a, b) => new Date(b.dataHora) - new Date(a.dataHora));
  }, [movimentacoes, filtroPeriodo, filtroTipo]);

  const totalFiltrado = useMemo(
    () => movimentacoesFiltradas.reduce((total, mov) => total + calcularTotalMovimentacao(mov), 0),
    [movimentacoesFiltradas],
  );

  function describeItens(itens) {
    return itens
      .map((item) => {
        const prod = produtosPorId.get(item.produtoId);
        return `${item.quantidade}× ${prod ? prod.nome : 'Produto removido'} (${formatCurrency(item.precoUnitario)})`;
      })
      .join(', ');
  }

  return (
    <PagePane>
      {loading && <p className="status-message">Carregando relatórios...</p>}
      {error && <p className="error-message" role="alert">Erro: {error}</p>}

      {!loading && !error && resumo && (
        <>
          <div className="dashboard-grid">
            <Card
              title="Vendas no mês"
              subtitle={formatCurrency(resumo.vendasMes.total)}
              description={`${resumo.vendasMes.quantidade} venda(s) no mês atual`}
              imageLabel="MÊS"
              imageTone="success"
            />
            <Card
              title="Situação do estoque"
              subtitle={`${resumo.produtosEstoqueBaixo.length} item(ns) baixo(s)`}
              description={
                resumo.produtosEstoqueBaixo.length > 0
                  ? `Abaixo de ${resumo.estoqueBaixoLimite} unidades`
                  : 'Nenhum produto crítico no momento'
              }
              imageLabel="📦"
              imageTone={resumo.produtosEstoqueBaixo.length > 0 ? 'warning' : 'success'}
            />
          </div>

          {resumo.produtosEstoqueBaixo.length > 0 && (
            <>
              <h2 className="section-title">Itens com estoque baixo</h2>
              <div className="cards-stack">
                {resumo.produtosEstoqueBaixo.map((produto) => (
                  <Card
                    key={produto.id}
                    title={produto.nome}
                    value={produto.quantidadeAtual === 0 ? 'Sem estoque' : `${produto.quantidadeAtual} unid.`}
                    valueTone={produto.quantidadeAtual === 0 ? 'danger' : 'warning'}
                    description={`Mínimo recomendado: ${resumo.estoqueBaixoLimite} unidades`}
                    imageLabel="!"
                    imageTone={produto.quantidadeAtual === 0 ? 'danger' : 'warning'}
                  />
                ))}
              </div>
            </>
          )}

          <h2 className="section-title">Histórico de movimentações</h2>

          <div className="report-filters">
            <div>
              <p className="filter-label">Tipo</p>
              <div className="filter-pills" role="group" aria-label="Filtrar por tipo">
                {[
                  { id: 'TODOS', label: 'Todos' },
                  { id: 'VENDA', label: 'Vendas' },
                  { id: 'ENTRADA', label: 'Entradas' },
                  { id: 'AJUSTE', label: 'Ajustes' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`pill-button ${filtroTipo === opt.id ? 'active' : ''}`}
                    onClick={() => setFiltroTipo(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="filter-label">Período</p>
              <div className="filter-pills" role="group" aria-label="Filtrar por período">
                {[
                  { id: 'HOJE', label: 'Hoje' },
                  { id: 'MES', label: 'Mês atual' },
                  { id: 'TUDO', label: 'Todo período' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`pill-button ${filtroPeriodo === opt.id ? 'active' : ''}`}
                    onClick={() => setFiltroPeriodo(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Card
            title="Total no filtro selecionado"
            subtitle={formatCurrency(totalFiltrado)}
            description={`${movimentacoesFiltradas.length} movimentação(ões) encontrada(s)`}
            imageLabel="∑"
          />

          {movimentacoesFiltradas.length === 0 ? (
            <p className="status-message">Nenhuma movimentação para os filtros selecionados.</p>
          ) : (
            <div className="history-list">
              {movimentacoesFiltradas.map((mov) => (
                <div key={mov.id} className="history-item">
                  <div className="history-item-header">
                    <span className={`history-badge ${mov.tipo.toLowerCase()}`}>{mov.tipo}</span>
                    <strong>{formatCurrency(calcularTotalMovimentacao(mov))}</strong>
                  </div>
                  <p className="history-items-text">{describeItens(mov.itens)}</p>
                  <p className="card-text">
                    {new Date(mov.dataHora).toLocaleString('pt-BR')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </PagePane>
  );
}

export default RelatoriosPage;
