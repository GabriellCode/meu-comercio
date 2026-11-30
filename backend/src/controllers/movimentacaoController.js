import dbController from '../dbController.js';
import { validateMovimentacao, buildMovimentacao, MovimentoTipos } from '../models/movimentacao.js';

function handleError(res, error, status = 500) {
  res.status(status).json({ sucesso: false, erro: error.message || String(error) });
}

function calcularNovaQuantidade(tipo, quantidadeAtual, quantidadeItem) {
  if (tipo === MovimentoTipos.ENTRADA) {
    return quantidadeAtual + quantidadeItem;
  }

  if (tipo === MovimentoTipos.VENDA) {
    return quantidadeAtual - quantidadeItem;
  }

  if (tipo === MovimentoTipos.AJUSTE) {
    return quantidadeItem;
  }

  throw new Error(`Tipo de movimentação inválido: ${tipo}`);
}

export function getAllMovimentacoes(req, res) {
  try {
    const movimentacoes = dbController.getAll('movimentacoes');
    res.json({ sucesso: true, quantidade: movimentacoes.length, dados: movimentacoes });
  } catch (error) {
    handleError(res, error);
  }
}

export function getMovimentacaoById(req, res) {
  try {
    const movimentacao = dbController.getById('movimentacoes', String(req.params.id));

    if (!movimentacao) {
      return res.status(404).json({ sucesso: false, erro: `Movimentação com ID ${req.params.id} não encontrada` });
    }

    res.json({ sucesso: true, dados: movimentacao });
  } catch (error) {
    handleError(res, error);
  }
}

export function createMovimentacao(req, res) {
  try {
    const movimentacaoData = buildMovimentacao(req.body);
    const validationErrors = validateMovimentacao(movimentacaoData);

    if (validationErrors.length > 0) {
      return res.status(400).json({
        sucesso: false,
        erro: validationErrors[0],
        erros: validationErrors,
      });
    }

    const estoqueAnterior = new Map();
    const estoqueSimulado = new Map();

    for (const item of movimentacaoData.itens) {
      const produto = dbController.getById('produtos', item.produtoId);

      if (!produto) {
        return res.status(404).json({
          sucesso: false,
          erro: `Produto com ID ${item.produtoId} não encontrado`,
        });
      }

      if (!estoqueAnterior.has(produto.id)) {
        estoqueAnterior.set(produto.id, produto.quantidadeAtual);
        estoqueSimulado.set(produto.id, produto.quantidadeAtual);
      }

      const saldoAtual = estoqueSimulado.get(produto.id);

      if (movimentacaoData.tipo === MovimentoTipos.VENDA && saldoAtual < item.quantidade) {
        return res.status(400).json({
          sucesso: false,
          erro: `Estoque insuficiente para "${produto.nome}". Disponível: ${saldoAtual}, solicitado: ${item.quantidade}`,
        });
      }

      if (movimentacaoData.tipo === MovimentoTipos.AJUSTE && item.quantidade < 0) {
        return res.status(400).json({
          sucesso: false,
          erro: `Ajuste inválido para "${produto.nome}". Quantidade não pode ser negativa.`,
        });
      }

      const novoSaldo = calcularNovaQuantidade(movimentacaoData.tipo, saldoAtual, item.quantidade);
      estoqueSimulado.set(produto.id, novoSaldo);
    }

    try {
      for (const [produtoId, novaQuantidade] of estoqueSimulado.entries()) {
        dbController.update('produtos', produtoId, { quantidadeAtual: novaQuantidade });
      }
    } catch (error) {
      for (const [produtoId, quantidade] of estoqueAnterior.entries()) {
        dbController.update('produtos', produtoId, { quantidadeAtual: quantidade });
      }
      throw error;
    }

    const novaMovimentacao = dbController.insert('movimentacoes', movimentacaoData);
    res.status(201).json({ sucesso: true, mensagem: 'Movimentação criada com sucesso', dados: novaMovimentacao });
  } catch (error) {
    handleError(res, error);
  }
}
