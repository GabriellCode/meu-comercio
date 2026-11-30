const DEV_FALLBACK_SECRET = 'meucomercio-local-dev-secret';
let warnedFallback = false;

export function getJwtSecret() {
  const configured = process.env.JWT_SECRET?.trim();
  const isProduction = process.env.NODE_ENV === 'production';

  if (isProduction) {
    if (!configured || configured === 'change-me' || configured === DEV_FALLBACK_SECRET) {
      throw new Error('JWT_SECRET must be configured; production cannot use the example placeholder');
    }
    return configured;
  }

  if (!configured) {
    if (!warnedFallback && process.env.NODE_ENV !== 'test') {
      warnedFallback = true;
      console.warn(
        'Aviso: JWT_SECRET não definido. Usando chave local de desenvolvimento (defina JWT_SECRET em backend/.env para personalizar).',
      );
    }
    return DEV_FALLBACK_SECRET;
  }

  return configured;
}
