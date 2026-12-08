// Preserve the exact library view only when navigation came from that
// same-origin library. Direct links still use their authored fallback.
export function restoreLibraryReturn(link) {
  if (!link || !document.referrer) return;
  const library = new URL(link.href);
  const previous = new URL(document.referrer);
  const normalized = pathname => pathname.replace(/\/index\.html$/, '/');
  if (previous.origin === library.origin
    && normalized(previous.pathname) === normalized(library.pathname)) {
    library.search = previous.search;
    link.href = library.href;
  }
}
