// Project only the lightweight fields the catalog needs from the registry.
export function toArticleListing({ id, title, date, category, excerpt, href, illustration }) {
  const thumbnail = illustration?.variants?.[0];
  return { id, title, date, category, excerpt, href, ...(thumbnail ? { thumbnail } : {}) };
}
