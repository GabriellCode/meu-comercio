const CART_STORAGE_KEY = 'meucomercio:caixaCarrinho';

export function readStoredCarrinho() {
  try {
    const raw = sessionStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistCarrinho(carrinho) {
  try {
    sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(carrinho));
  } catch {
    // ignore quota / private mode
  }
}

export function clearStoredCarrinho() {
  try {
    sessionStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // ignore
  }
}
