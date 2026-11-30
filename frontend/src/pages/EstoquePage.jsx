import { useCallback, useEffect, useMemo, useState } from 'react'
import Card from '../components/Card'
import BarcodeInput from '../components/BarcodeInput'
import ProdutoForm from '../components/ProdutoForm'
import PagePane from './PagePane'
import {
  createMovimentacao,
  createProduto,
  deleteProduto,
  getProdutos,
  updateProduto,
} from '../services/api.js'

const EMPTY_ENTRADA = { produtoId: '', produtoSearch: '', quantidade: '', precoUnitario: '' };
const EMPTY_AJUSTE = { produtoId: '', produtoSearch: '', quantidade: '' };
const LOW_STOCK_LIMIT = 5;

function formatCurrency(value) {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function getProdutosCompativeis(produtos, termo) {
  const valor = termo?.trim().toLowerCase();
  if (!valor) return produtos.slice(0, 6);

  return produtos.filter((produto) => {
    const nome = produto.nome?.toLowerCase() || '';
    const codigo = produto.codigoBarras?.toLowerCase() || '';
    return nome.includes(valor) || codigo.includes(valor);
  });
}

function EstoquePage({ isActive = true, pendingAction = null, onConsumeAction }) {
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [busca, setBusca] = useState('');
  const [filtroEstoque, setFiltroEstoque] = useState('TODOS');
  const [modalMode, setModalMode] = useState(null);
  const [selectedProduto, setSelectedProduto] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [entradaForm, setEntradaForm] = useState(EMPTY_ENTRADA);
  const [entradaError, setEntradaError] = useState(null);
  const [entradaSubmitting, setEntradaSubmitting] = useState(false);
  const [ajusteForm, setAjusteForm] = useState(EMPTY_AJUSTE);
  const [ajusteError, setAjusteError] = useState(null);
  const [ajusteSubmitting, setAjusteSubmitting] = useState(false);

  const loadProdutos = useCallback(async () => {
    setError(null);

    try {
      const response = await getProdutos();
      setProdutos(response.dados || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isActive) return;

    let cancelled = false;
    getProdutos()
      .then((response) => {
        if (!cancelled) {
          setProdutos(response.dados || []);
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

  const openCreateModal = useCallback(() => {
    setSelectedProduto(null);
    setFormError(null);
    setModalMode('produto');
  }, []);

  const openEditModal = useCallback((produto) => {
    setSelectedProduto(produto);
    setFormError(null);
    setModalMode('produto');
  }, []);

  const openEntradaModal = useCallback((produto = null) => {
    setEntradaForm(
      produto
        ? {
            produtoId: produto.id,
            produtoSearch: produto.nome,
            quantidade: '',
            precoUnitario: String(produto.precoCompra ?? ''),
          }
        : EMPTY_ENTRADA,
    );
    setEntradaError(null);
    setModalMode('entrada');
  }, []);

  const openAjusteModal = useCallback((produto = null) => {
    setAjusteForm(
      produto
        ? {
            produtoId: produto.id,
            produtoSearch: produto.nome,
            quantidade: String(produto.quantidadeAtual ?? ''),
          }
        : EMPTY_AJUSTE,
    );
    setAjusteError(null);
    setModalMode('ajuste');
  }, []);

  useEffect(() => {
    if (!isActive || !pendingAction) return;

    let cancelled = false;
    Promise.resolve().then(() => {
      if (cancelled) return;

      if (pendingAction.type === 'novo') {
        openCreateModal();
        onConsumeAction?.();
        return;
      }

      if (pendingAction.type === 'entrada') {
        if (pendingAction.produtoId) {
          const alvo = produtos.find((item) => item.id === pendingAction.produtoId);
          if (alvo) {
            openEntradaModal(alvo);
            onConsumeAction?.();
          } else if (!loading) {
            openEntradaModal(null);
            onConsumeAction?.();
          }
        } else {
          openEntradaModal(null);
          onConsumeAction?.();
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isActive, pendingAction, produtos, loading, openCreateModal, openEntradaModal, onConsumeAction]);

  const contadores = useMemo(() => {
    const baixo = produtos.filter((p) => p.quantidadeAtual > 0 && p.quantidadeAtual < LOW_STOCK_LIMIT).length;
    const zerado = produtos.filter((p) => p.quantidadeAtual === 0).length;
    return { todos: produtos.length, baixo: baixo + zerado, zerado };
  }, [produtos]);

  const produtosFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();

    return produtos.filter((produto) => {
      if (filtroEstoque === 'BAIXO' && produto.quantidadeAtual >= LOW_STOCK_LIMIT) {
        return false;
      }
      if (filtroEstoque === 'ZERADO' && produto.quantidadeAtual !== 0) {
        return false;
      }
      if (!termo) return true;

      return (
        produto.nome.toLowerCase().includes(termo) ||
        produto.codigoBarras.toLowerCase().includes(termo)
      );
    });
  }, [busca, produtos, filtroEstoque]);

  function handleProdutoSearchChange(setter, value) {
    setter((prev) => ({
      ...prev,
      produtoSearch: value,
      produtoId: '',
    }));
  }

  function handleEntradaSelection(produto) {
    setEntradaForm((prev) => ({
      ...prev,
      produtoId: produto.id,
      produtoSearch: produto.nome,
      precoUnitario: prev.precoUnitario || String(produto.precoCompra ?? ''),
    }));
  }

  function handleAjusteSelection(produto) {
    setAjusteForm((prev) => ({
      ...prev,
      produtoId: produto.id,
      produtoSearch: produto.nome,
      quantidade: String(produto.quantidadeAtual ?? ''),
    }));
  }

  function closeModal() {
    setModalMode(null);
    setSelectedProduto(null);
    setFormError(null);
    setEntradaError(null);
    setEntradaForm(EMPTY_ENTRADA);
    setAjusteError(null);
    setAjusteForm(EMPTY_AJUSTE);
  }

  async function handleSaveProduto(data) {
    setSubmitting(true);
    setFormError(null);
    setFeedback(null);

    try {
      if (selectedProduto) {
        await updateProduto(selectedProduto.id, data);
        setFeedback(`Produto "${data.nome}" atualizado com sucesso.`);
      } else {
        await createProduto(data);
        setFeedback(`Produto "${data.nome}" cadastrado com sucesso.`);
      }
      closeModal();
      await loadProdutos(true);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(produto) {
    const confirmacao = window.confirm(`Deseja realmente excluir "${produto.nome}"?`);
    if (!confirmacao) return;

    setFeedback(null);
    try {
      await deleteProduto(produto.id);
      setFeedback(`Produto "${produto.nome}" excluído.`);
      await loadProdutos(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleEntradaSubmit(event) {
    event.preventDefault();
    setEntradaSubmitting(true);
    setEntradaError(null);
    setFeedback(null);

    const produto = produtos.find((item) => item.id === entradaForm.produtoId);
    if (!produto) {
      setEntradaError('Toque em um produto da lista para selecionar.');
      setEntradaSubmitting(false);
      return;
    }

    const quantidade = Number(entradaForm.quantidade);
    if (!Number.isFinite(quantidade) || quantidade <= 0) {
      setEntradaError('Informe uma quantidade maior que zero.');
      setEntradaSubmitting(false);
      return;
    }

    try {
      await createMovimentacao({
        tipo: 'ENTRADA',
        dataHora: new Date().toISOString(),
        itens: [
          {
            produtoId: produto.id,
            quantidade,
            precoUnitario: Number(entradaForm.precoUnitario),
          },
        ],
      });
      closeModal();
      setFeedback(`Entrada registrada: +${quantidade} unid. de "${produto.nome}".`);
      await loadProdutos(true);
    } catch (err) {
      setEntradaError(err.message);
    } finally {
      setEntradaSubmitting(false);
    }
  }

  async function handleAjusteSubmit(event) {
    event.preventDefault();
    setAjusteSubmitting(true);
    setAjusteError(null);
    setFeedback(null);

    const produto = produtos.find((item) => item.id === ajusteForm.produtoId);
    if (!produto) {
      setAjusteError('Toque em um produto da lista para selecionar.');
      setAjusteSubmitting(false);
      return;
    }

    const novaQuantidade = Number(ajusteForm.quantidade);
    if (Number.isNaN(novaQuantidade) || novaQuantidade < 0) {
      setAjusteError('Informe uma quantidade válida (0 ou mais).');
      setAjusteSubmitting(false);
      return;
    }

    try {
      await createMovimentacao({
        tipo: 'AJUSTE',
        dataHora: new Date().toISOString(),
        itens: [
          {
            produtoId: produto.id,
            quantidade: novaQuantidade,
            precoUnitario: produto.precoCompra,
          },
        ],
      });
      closeModal();
      setFeedback(`Estoque de "${produto.nome}" ajustado para ${novaQuantidade} unid.`);
      await loadProdutos(true);
    } catch (err) {
      setAjusteError(err.message);
    } finally {
      setAjusteSubmitting(false);
    }
  }

  const produtoFormInitial = selectedProduto
    ? {
        codigoBarras: selectedProduto.codigoBarras,
        nome: selectedProduto.nome,
        quantidadeAtual: String(selectedProduto.quantidadeAtual),
        precoCompra: String(selectedProduto.precoCompra),
        precoVenda: String(selectedProduto.precoVenda),
      }
    : null;

  const produtoAjusteSelecionado = produtos.find((produto) => produto.id === ajusteForm.produtoId);
  const produtoEntradaSelecionado = produtos.find((produto) => produto.id === entradaForm.produtoId);

  return (
    <PagePane>
      <div className="toolbar">
        <input
          className="search-input"
          type="search"
          placeholder="Buscar produto por nome ou código..."
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
          aria-label="Buscar produtos"
        />
        <div className="toolbar-actions">
          <button type="button" className="primary-button toolbar-button" onClick={openCreateModal}>
            + Novo produto
          </button>
          <button type="button" className="secondary-button" onClick={() => openEntradaModal(null)}>
            📥 Entrada
          </button>
          <button type="button" className="secondary-button" onClick={() => openAjusteModal(null)}>
            ✎ Ajuste
          </button>
        </div>

        <div className="filter-pills" role="group" aria-label="Filtrar estoque">
          <button
            type="button"
            className={`pill-button ${filtroEstoque === 'TODOS' ? 'active' : ''}`}
            onClick={() => setFiltroEstoque('TODOS')}
          >
            Todos ({contadores.todos})
          </button>
          <button
            type="button"
            className={`pill-button ${filtroEstoque === 'BAIXO' ? 'active' : ''}`}
            onClick={() => setFiltroEstoque('BAIXO')}
          >
            Estoque baixo ({contadores.baixo})
          </button>
          <button
            type="button"
            className={`pill-button ${filtroEstoque === 'ZERADO' ? 'active' : ''}`}
            onClick={() => setFiltroEstoque('ZERADO')}
          >
            Sem estoque ({contadores.zerado})
          </button>
        </div>
      </div>

      {feedback && <p className="success-message" role="status">{feedback}</p>}
      {loading && <p className="status-message">Carregando produtos...</p>}
      {error && <p className="error-message" role="alert">Erro: {error}</p>}
      {!loading && !error && produtosFiltrados.length === 0 && (
        <p className="status-message">
          {busca || filtroEstoque !== 'TODOS'
            ? 'Nenhum produto encontrado com este filtro.'
            : 'Nenhum produto cadastrado. Toque em "+ Novo produto" para começar.'}
        </p>
      )}

      <div className="cards-stack">
        {produtosFiltrados.map((produto) => {
          const isZero = produto.quantidadeAtual === 0;
          const isLow = produto.quantidadeAtual > 0 && produto.quantidadeAtual < LOW_STOCK_LIMIT;
          const tone = isZero ? 'danger' : isLow ? 'warning' : 'success';

          return (
            <Card
              key={produto.id}
              title={produto.nome}
              subtitle={`Venda: ${formatCurrency(produto.precoVenda)}`}
              value={isZero ? 'Sem estoque' : `${produto.quantidadeAtual} unid.`}
              valueTone={tone}
              description={`Compra: ${formatCurrency(produto.precoCompra)} · Cód. ${produto.codigoBarras}`}
              imageLabel={produto.nome?.slice(0, 2).toUpperCase()}
              imageTone={isZero ? 'danger' : isLow ? 'warning' : 'default'}
              actions={
                <>
                  <button
                    type="button"
                    className="action-pill primary"
                    onClick={() => openEntradaModal(produto)}
                  >
                    + Entrada
                  </button>
                  <button
                    type="button"
                    className="action-pill"
                    onClick={() => openAjusteModal(produto)}
                  >
                    Ajustar
                  </button>
                  <button
                    type="button"
                    className="action-pill"
                    onClick={() => openEditModal(produto)}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="action-pill danger"
                    onClick={() => handleDelete(produto)}
                  >
                    Excluir
                  </button>
                </>
              }
            />
          );
        })}
      </div>

      {modalMode && (
        <>
          <div className="modal-backdrop" onClick={closeModal} />
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal-header">
              <h2>
                {modalMode === 'entrada'
                  ? 'Entrada de mercadoria'
                  : modalMode === 'ajuste'
                    ? 'Ajustar estoque'
                    : selectedProduto
                      ? 'Editar produto'
                      : 'Novo produto'}
              </h2>
              <button type="button" className="modal-close" onClick={closeModal} aria-label="Fechar">
                ×
              </button>
            </div>

            {modalMode === 'produto' && (
              <>
                {formError && <p className="error-message" role="alert">{formError}</p>}
                <ProdutoForm
                  key={selectedProduto?.id || 'novo'}
                  initialData={produtoFormInitial}
                  onSubmit={handleSaveProduto}
                  onCancel={closeModal}
                  submitting={submitting}
                  submitLabel={selectedProduto ? 'Atualizar' : 'Cadastrar'}
                />
              </>
            )}

            {modalMode === 'entrada' && (
              <form className="user-form" onSubmit={handleEntradaSubmit}>
                {entradaError && <p className="error-message" role="alert">{entradaError}</p>}
                <BarcodeInput
                  label="Produto"
                  placeholder="Digite o nome ou código..."
                  value={entradaForm.produtoSearch}
                  onChange={(value) => handleProdutoSearchChange(setEntradaForm, value)}
                  onSelectSuggestion={handleEntradaSelection}
                  suggestions={
                    entradaForm.produtoId
                      ? []
                      : getProdutosCompativeis(produtos, entradaForm.produtoSearch).map((produto) => ({
                          id: produto.id,
                          label: `${produto.nome} (${produto.quantidadeAtual} unid.)`,
                          ...produto,
                        }))
                  }
                  emptyMessage="Nenhum produto compatível encontrado. Tente outro nome ou código."
                  required
                />
                {produtoEntradaSelecionado && (
                  <p className="selected-pill">
                    Selecionado: <strong>{produtoEntradaSelecionado.nome}</strong> (estoque atual:{' '}
                    {produtoEntradaSelecionado.quantidadeAtual} unid.)
                  </p>
                )}
                <label>
                  Quantidade que chegou
                  <input
                    type="number"
                    min="1"
                    step="1"
                    placeholder="Ex.: 10"
                    value={entradaForm.quantidade}
                    onChange={(event) =>
                      setEntradaForm((prev) => ({ ...prev, quantidade: event.target.value }))
                    }
                    required
                  />
                </label>
                <label>
                  Preço de compra unitário (R$)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Ex.: 12.50"
                    value={entradaForm.precoUnitario}
                    onChange={(event) =>
                      setEntradaForm((prev) => ({ ...prev, precoUnitario: event.target.value }))
                    }
                    required
                  />
                </label>
                <div className="form-actions">
                  <button type="button" className="secondary-button" onClick={closeModal} disabled={entradaSubmitting}>
                    Cancelar
                  </button>
                  <button type="submit" className="primary-button" disabled={entradaSubmitting}>
                    {entradaSubmitting ? 'Salvando...' : 'Confirmar entrada'}
                  </button>
                </div>
              </form>
            )}

            {modalMode === 'ajuste' && (
              <form className="user-form" onSubmit={handleAjusteSubmit}>
                {ajusteError && <p className="error-message" role="alert">{ajusteError}</p>}
                <BarcodeInput
                  label="Produto"
                  placeholder="Digite o nome ou código..."
                  value={ajusteForm.produtoSearch}
                  onChange={(value) => handleProdutoSearchChange(setAjusteForm, value)}
                  onSelectSuggestion={handleAjusteSelection}
                  suggestions={
                    ajusteForm.produtoId
                      ? []
                      : getProdutosCompativeis(produtos, ajusteForm.produtoSearch).map((produto) => ({
                          id: produto.id,
                          label: `${produto.nome} (${produto.quantidadeAtual} unid.)`,
                          ...produto,
                        }))
                  }
                  emptyMessage="Nenhum produto compatível encontrado. Tente outro nome ou código."
                  required
                />
                {produtoAjusteSelecionado && (
                  <p className="selected-pill">
                    Selecionado: <strong>{produtoAjusteSelecionado.nome}</strong> (estoque atual:{' '}
                    {produtoAjusteSelecionado.quantidadeAtual} unid.)
                  </p>
                )}
                <label>
                  Nova quantidade no estoque
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={ajusteForm.quantidade}
                    onChange={(event) =>
                      setAjusteForm((prev) => ({ ...prev, quantidade: event.target.value }))
                    }
                    required
                  />
                </label>
                <p className="card-text">
                  A quantidade informada substituirá o estoque atual deste produto.
                </p>
                <div className="form-actions">
                  <button type="button" className="secondary-button" onClick={closeModal} disabled={ajusteSubmitting}>
                    Cancelar
                  </button>
                  <button type="submit" className="primary-button" disabled={ajusteSubmitting}>
                    {ajusteSubmitting ? 'Ajustando...' : 'Confirmar ajuste'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </>
      )}
    </PagePane>
  );
}

export default EstoquePage;
