/**
 * Domínio Produto
 */

export function validateProduto(data) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    errors.push('Dados do produto inválidos');
    return errors;
  }

  if (!data.codigoBarras || typeof data.codigoBarras !== 'string' || !data.codigoBarras.trim()) {
    errors.push('codigoBarras é obrigatório e deve ser string');
  }

  if (!data.nome || typeof data.nome !== 'string' || !data.nome.trim()) {
    errors.push('nome é obrigatório e deve ser string');
  }

  const qtd = Number(data.quantidadeAtual);
  if (data.quantidadeAtual === undefined || !Number.isFinite(qtd) || qtd < 0) {
    errors.push('quantidadeAtual é obrigatório e deve ser número maior ou igual a 0');
  }

  const compra = Number(data.precoCompra);
  if (data.precoCompra === undefined || !Number.isFinite(compra) || compra < 0) {
    errors.push('precoCompra é obrigatório e deve ser número maior ou igual a 0');
  }

  const venda = Number(data.precoVenda);
  if (data.precoVenda === undefined || !Number.isFinite(venda) || venda < 0) {
    errors.push('precoVenda é obrigatório e deve ser número maior ou igual a 0');
  }

  return errors;
}

export function buildProduto(data) {
  const produto = {
    codigoBarras: String(data?.codigoBarras ?? '').trim(),
    nome: String(data?.nome ?? '').trim(),
    quantidadeAtual: Number(data?.quantidadeAtual ?? 0),
    precoCompra: Number(data?.precoCompra ?? 0),
    precoVenda: Number(data?.precoVenda ?? 0),
  };

  if (data?.id) {
    produto.id = String(data.id);
  }

  return produto;
}
