/**
 * Domínio Movimentação
 */

export const MovimentoTipos = {
  ENTRADA: 'ENTRADA',
  VENDA: 'VENDA',
  AJUSTE: 'AJUSTE',
};

const validTipos = new Set(Object.values(MovimentoTipos));

export function validateMovimentacao(data) {
  const errors = [];

  if (!data || typeof data !== 'object') {
    errors.push('Dados de movimentação inválidos');
    return errors;
  }

  if (!data.tipo || !validTipos.has(data.tipo)) {
    errors.push('tipo é obrigatório e deve ser ENTRADA, VENDA ou AJUSTE');
  }

  if (!data.dataHora || Number.isNaN(Date.parse(data.dataHora))) {
    errors.push('dataHora é obrigatório e deve ser uma data válida');
  }

  if (!Array.isArray(data.itens) || data.itens.length === 0) {
    errors.push('itens é obrigatório e deve ser um array não vazio');
  } else {
    data.itens.forEach((item, index) => {
      if (!item.produtoId) {
        errors.push(`itens[${index}].produtoId é obrigatório`);
      }

      const quantidade = Number(item.quantidade);
      if (item.quantidade === undefined || !Number.isFinite(quantidade)) {
        errors.push(`itens[${index}].quantidade é obrigatório e deve ser número`);
      } else if (data.tipo === MovimentoTipos.AJUSTE && quantidade < 0) {
        errors.push(`itens[${index}].quantidade não pode ser negativa`);
      } else if (
        (data.tipo === MovimentoTipos.ENTRADA || data.tipo === MovimentoTipos.VENDA) &&
        quantidade <= 0
      ) {
        errors.push(`itens[${index}].quantidade deve ser maior que zero`);
      }

      const precoUnitario = Number(item.precoUnitario);
      if (item.precoUnitario === undefined || !Number.isFinite(precoUnitario) || precoUnitario < 0) {
        errors.push(`itens[${index}].precoUnitario é obrigatório e deve ser número maior ou igual a 0`);
      }
    });
  }

  return errors;
}

export function buildMovimentacao(data) {
  const rawDate = data?.dataHora ? new Date(data.dataHora) : new Date();
  const dataHora = Number.isNaN(rawDate.getTime()) ? '' : rawDate.toISOString();

  const movimentacao = {
    tipo: data?.tipo,
    dataHora,
    itens: Array.isArray(data?.itens)
      ? data.itens.map((item) => ({
          produtoId: item?.produtoId !== undefined && item?.produtoId !== null ? String(item.produtoId) : '',
          quantidade: Number(item?.quantidade),
          precoUnitario: Number(item?.precoUnitario),
        }))
      : [],
  };

  if (data?.observacao && String(data.observacao).trim()) {
    movimentacao.observacao = String(data.observacao).trim();
  }

  if (data?.id) {
    movimentacao.id = String(data.id);
  }

  return movimentacao;
}
