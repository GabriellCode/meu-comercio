import { useCallback, useEffect, useMemo, useState } from 'react'
import Card from '../components/Card'
import ScanCode from '../components/ScanCode'
import PagePane from './PagePane'
import { createMovimentacao, getMovimentacoes, getProdutos } from '../services/api.js'
import { clearStoredCarrinho, persistCarrinho, readStoredCarrinho } from '../utils/cartStorage.js'

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function isToday(dateString) {
  const date = new Date(dateString);
  const hoje = new Date();
  return (
    date.getFullYear() === hoje.getFullYear() &&
    date.getMonth() === hoje.getMonth() &&
    date.getDate() === hoje.getDate()
  );
}

function calcularTotalMovimentacao(movimentacao) {
  return movimentacao.itens.reduce(
    (total, item) => total + item.quantidade * item.precoUnitario,
    0,
  );
}

function syncCarrinhoComProdutos(prev, freshProdutos) {
  return prev
    .map((item) => {
      const atual = freshProdutos.find((p) => p.id === item.produtoId);
      if (!atual) return null;
      return {
        ...item,
        nome: atual.nome,
        precoUnitario: atual.precoVenda,
        estoqueDisponivel: atual.quantidadeAtual,
        quantidade: Math.min(item.quantidade, Math.max(atual.quantidadeAtual, 0)),
      };
    })
    .filter((item) => item && item.quantidade > 0);
}

function CaixaPage({ isActive = true, onCartCountChange }) {
  const [produtos, setProdutos] = useState([]);
  const [movimentacoes, setMovimentacoes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busca, setBusca] = useState('');
  const [carrinho, setCarrinho] = useState(readStoredCarrinho);
  const [valorRecebido, setValorRecebido] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [vendaError, setVendaError] = useState(null);
  const [vendaSuccess, setVendaSuccess] = useState(null);
  const [isScanning, setIsScanning] = useState(false);

  const loadData = useCallback(async () => {
    setError(null);

    try {
      const [produtosResponse, movimentacoesResponse] = await Promise.all([
        getProdutos(),
        getMovimentacoes(),
      ]);
      const freshProdutos = produtosResponse.dados || [];
      setProdutos(freshProdutos);
      setMovimentacoes(movimentacoesResponse.dados || []);
      setCarrinho((prev) => syncCarrinhoComProdutos(prev, freshProdutos));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isActive) return;

    let cancelled = false;
    Promise.all([getProdutos(), getMovimentacoes()])
      .then(([produtosResponse, movimentacoesResponse]) => {
        if (!cancelled) {
          const freshProdutos = produtosResponse.dados || [];
          setProdutos(freshProdutos);
          setMovimentacoes(movimentacoesResponse.dados || []);
          setCarrinho((prev) => syncCarrinhoComProdutos(prev, freshProdutos));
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

  useEffect(() => {
    persistCarrinho(carrinho);
    const totalUnidades = carrinho.reduce((total, item) => total + item.quantidade, 0);
    onCartCountChange?.(totalUnidades);
  }, [carrinho, onCartCountChange]);

  const produtosPorId = useMemo(() => {
    const mapa = new Map();
    for (const produto of produtos) {
      mapa.set(produto.id, produto);
    }
    return mapa;
  }, [produtos]);

  const produtosVisiveis = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const lista = termo
      ? produtos.filter(
          (produto) =>
            produto.nome.toLowerCase().includes(termo) ||
            produto.codigoBarras.toLowerCase().includes(termo),
        )
      : produtos;

    return [...lista].sort((a, b) => {
      if (a.quantidadeAtual > 0 && b.quantidadeAtual === 0) return -1;
      if (a.quantidadeAtual === 0 && b.quantidadeAtual > 0) return 1;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
  }, [busca, produtos]);

  const movimentacoesHoje = useMemo(
    () => movimentacoes.filter((mov) => isToday(mov.dataHora)),
    [movimentacoes],
  );

  const totalVendasHoje = useMemo(
    () =>
      movimentacoesHoje
        .filter((mov) => mov.tipo === 'VENDA')
        .reduce((total, mov) => total + calcularTotalMovimentacao(mov), 0),
    [movimentacoesHoje],
  );

  const totalCarrinho = useMemo(
    () => carrinho.reduce((total, item) => total + item.quantidade * item.precoUnitario, 0),
    [carrinho],
  );

  const troco = useMemo(() => {
    const recebido = Number(String(valorRecebido).replace(',', '.'));
    if (!valorRecebido || Number.isNaN(recebido)) return null;
    return recebido - totalCarrinho;
  }, [valorRecebido, totalCarrinho]);

  const historicoRecente = useMemo(
    () =>
      [...movimentacoes]
        .sort((a, b) => new Date(b.dataHora) - new Date(a.dataHora))
        .slice(0, 5),
    [movimentacoes],
  );

  function adicionarAoCarrinho(produto) {
    setVendaError(null);
    setVendaSuccess(null);
    setCarrinho((prev) => {
      const existente = prev.find((item) => item.produtoId === produto.id);
      if (existente) {
        if (existente.quantidade >= produto.quantidadeAtual) {
          setVendaError(`Estoque insuficiente para "${produto.nome}" (disponível: ${produto.quantidadeAtual}).`);
          return prev;
        }
        return prev.map((item) =>
          item.produtoId === produto.id ? { ...item, quantidade: item.quantidade + 1 } : item,
        );
      }

      if (produto.quantidadeAtual < 1) {
        setVendaError(`"${produto.nome}" está sem estoque.`);
        return prev;
      }

      return [
        ...prev,
        {
          produtoId: produto.id,
          nome: produto.nome,
          quantidade: 1,
          precoUnitario: produto.precoVenda,
          estoqueDisponivel: produto.quantidadeAtual,
        },
      ];
    });
    if (busca.trim()) {
      setBusca('');
    }
  }

  function handleCodeDetected(code) {
    const codigo = String(code || '').trim();
    if (!codigo) return;

    const exato = produtos.find((produto) => produto.codigoBarras === codigo);
    if (exato) {
      adicionarAoCarrinho(exato);
      return;
    }

    setBusca(codigo);
    setVendaError(`Produto não encontrado para o código "${codigo}".`);
  }

  function handleSearchKeyDown(event) {
    if (event.key !== 'Enter') return;
    const termo = busca.trim();
    if (!termo) return;

    const exato = produtos.find((p) => p.codigoBarras === termo);
    if (exato) {
      event.preventDefault();
      adicionarAoCarrinho(exato);
    } else if (produtosVisiveis.length === 1) {
      event.preventDefault();
      adicionarAoCarrinho(produtosVisiveis[0]);
    }
  }

  function removerDoCarrinho(produtoId) {
    setCarrinho((prev) => prev.filter((item) => item.produtoId !== produtoId));
  }

  function alterarQuantidade(produtoId, delta) {
    setVendaError(null);
    setVendaSuccess(null);
    setCarrinho((prev) =>
      prev
        .map((item) => {
          if (item.produtoId !== produtoId) return item;

          const novaQuantidade = item.quantidade + delta;
          if (novaQuantidade <= 0) return null;
          if (novaQuantidade > item.estoqueDisponivel) {
            setVendaError(`Estoque insuficiente para "${item.nome}" (máximo: ${item.estoqueDisponivel}).`);
            return item;
          }
          return { ...item, quantidade: novaQuantidade };
        })
        .filter(Boolean),
    );
  }

  function limparCarrinho() {
    setCarrinho([]);
    setValorRecebido('');
    setVendaError(null);
    setVendaSuccess(null);
  }

  async function confirmarVenda() {
    if (carrinho.length === 0) return;

    setSubmitting(true);
    setVendaError(null);
    setVendaSuccess(null);

    try {
      await createMovimentacao({
        tipo: 'VENDA',
        dataHora: new Date().toISOString(),
        itens: carrinho.map((item) => ({
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          precoUnitario: item.precoUnitario,
        })),
      });
      const totalVendido = totalCarrinho;
      setCarrinho([]);
      setValorRecebido('');
      clearStoredCarrinho();
      setVendaSuccess(`Venda confirmada com sucesso: ${formatCurrency(totalVendido)}`);
      await loadData();
    } catch (err) {
      setVendaError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function describeItens(itens) {
    return itens
      .map((item) => {
        const prod = produtosPorId.get(item.produtoId);
        return `${item.quantidade}× ${prod ? prod.nome : 'Produto removido'}`;
      })
      .join(', ');
  }

  return (
    <PagePane>
      <div className="toolbar">
        <div className="barcode-input-wrapper">
          <input
            className="search-input"
            type="search"
            placeholder="Buscar produto ou código de barras..."
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            onKeyDown={handleSearchKeyDown}
            aria-label="Buscar produtos para o caixa"
          />
          <button
            type="button"
            className="barcode-scan-button"
            onClick={() => setIsScanning((prev) => !prev)}
            aria-label={isScanning ? 'Fechar leitor de código' : 'Ler código de barras'}
            title="Ler código de barras com a câmera"
          >
            📷
          </button>
        </div>
      </div>

      {isActive && isScanning && (
        <div className="barcode-scan-panel">
          <p className="barcode-scan-help">
            Aponte a câmera para o código. Para repetir o mesmo item, afaste e aproxime de novo.
          </p>
          <ScanCode onCodeDetected={handleCodeDetected} />
          <button type="button" className="secondary-button" onClick={() => setIsScanning(false)}>
            Fechar câmera
          </button>
        </div>
      )}

      {loading && <p className="status-message">Carregando caixa...</p>}
      {error && <p className="error-message" role="alert">Erro: {error}</p>}

      {!loading && !error && (
        <>
          <div className="section-row">
            <Card
              title="Vendas hoje"
              subtitle={formatCurrency(totalVendasHoje)}
              description={`${movimentacoesHoje.filter((mov) => mov.tipo === 'VENDA').length} venda(s)`}
              imageLabel="R$"
              imageTone="success"
            />
            <Card
              title="Carrinho atual"
              subtitle={formatCurrency(totalCarrinho)}
              description={`${carrinho.reduce((total, item) => total + item.quantidade, 0)} unid.`}
              imageLabel="🛒"
            />
          </div>

          {vendaError && <p className="error-message" role="alert">{vendaError}</p>}
          {vendaSuccess && <p className="success-message" role="status">{vendaSuccess}</p>}

          {carrinho.length > 0 && (
            <section className="cart-panel" aria-label="Carrinho da venda">
              <h2 className="section-title">Carrinho da venda</h2>
              <div className="cart-list">
                {carrinho.map((item) => (
                  <div className="cart-item" key={item.produtoId}>
                    <div className="cart-item-info">
                      <strong>{item.nome}</strong>
                      <span>
                        {item.quantidade} × {formatCurrency(item.precoUnitario)} ={' '}
                        <strong>{formatCurrency(item.quantidade * item.precoUnitario)}</strong>
                      </span>
                    </div>
                    <div className="cart-item-actions">
                      <div className="cart-qty-controls">
                        <button
                          type="button"
                          className="cart-qty-button"
                          onClick={() => alterarQuantidade(item.produtoId, -1)}
                          aria-label={`Diminuir ${item.nome}`}
                        >
                          −
                        </button>
                        <span className="cart-qty-value">{item.quantidade}</span>
                        <button
                          type="button"
                          className="cart-qty-button"
                          onClick={() => alterarQuantidade(item.produtoId, 1)}
                          aria-label={`Aumentar ${item.nome}`}
                        >
                          +
                        </button>
                      </div>
                      <button
                        type="button"
                        className="action-pill danger"
                        onClick={() => removerDoCarrinho(item.produtoId)}
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="cart-total">
                <span>Total a pagar</span>
                <span>{formatCurrency(totalCarrinho)}</span>
              </div>

              <div className="troco-box">
                <label className="troco-label">
                  Valor recebido em dinheiro (opcional)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Ex.: 50.00"
                    value={valorRecebido}
                    onChange={(event) => setValorRecebido(event.target.value)}
                  />
                </label>
                {troco !== null && (
                  <p className={troco >= 0 ? 'troco-result ok' : 'troco-result falta'}>
                    {troco >= 0
                      ? `Troco: ${formatCurrency(troco)}`
                      : `Faltam: ${formatCurrency(Math.abs(troco))}`}
                  </p>
                )}
              </div>

              <div className="form-actions">
                <button type="button" className="secondary-button" onClick={limparCarrinho} disabled={submitting}>
                  Limpar
                </button>
                <button
                  type="button"
                  className="primary-button confirm-sale-button"
                  onClick={confirmarVenda}
                  disabled={submitting}
                >
                  {submitting ? 'Confirmando...' : '✓ Confirmar venda'}
                </button>
              </div>
            </section>
          )}

          <section aria-label="Produtos disponíveis">
            <h2 className="section-title">
              {busca.trim() ? `Resultados da busca (${produtosVisiveis.length})` : 'Toque para adicionar ao carrinho'}
            </h2>
            {produtosVisiveis.length === 0 ? (
              <p className="status-message">
                {busca.trim()
                  ? 'Nenhum produto encontrado para esta busca.'
                  : 'Nenhum produto cadastrado no estoque ainda.'}
              </p>
            ) : (
              <div className="cards-stack">
                {produtosVisiveis.map((produto) => {
                  const semEstoque = produto.quantidadeAtual < 1;
                  const noCarrinho = carrinho.find((item) => item.produtoId === produto.id)?.quantidade || 0;

                  return (
                    <Card
                      key={produto.id}
                      title={produto.nome}
                      subtitle={formatCurrency(produto.precoVenda)}
                      value={semEstoque ? 'Sem estoque' : `${produto.quantidadeAtual} unid.`}
                      valueTone={semEstoque ? 'danger' : produto.quantidadeAtual < 5 ? 'warning' : 'success'}
                      description={`Cód. ${produto.codigoBarras}${noCarrinho > 0 ? ` · ${noCarrinho} no carrinho` : ''}`}
                      imageLabel={produto.nome?.slice(0, 2).toUpperCase()}
                      imageTone={semEstoque ? 'danger' : 'default'}
                      actions={
                        <button
                          type="button"
                          className="action-pill primary"
                          onClick={() => adicionarAoCarrinho(produto)}
                          disabled={semEstoque}
                        >
                          {semEstoque ? 'Indisponível' : '+ Adicionar'}
                        </button>
                      }
                    />
                  );
                })}
              </div>
            )}
          </section>

          <section aria-label="Últimas movimentações">
            <h2 className="section-title">Últimas movimentações</h2>
            {historicoRecente.length === 0 ? (
              <p className="status-message">Nenhuma movimentação registrada.</p>
            ) : (
              <div className="history-list">
                {historicoRecente.map((mov) => (
                  <div className="history-item" key={mov.id}>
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
          </section>
        </>
      )}
    </PagePane>
  );
}

export default CaixaPage;
