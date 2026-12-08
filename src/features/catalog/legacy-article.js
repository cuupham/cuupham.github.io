// Keep the article id from the stub's existing manual link, not the incoming query.
const link = document.querySelector('body a[href]');
if (link) {
  const target = new URL(link.href);
  if (target.origin === location.origin && target.pathname === '/bai-viet/bai-viet.html' &&
      target.searchParams.has('bai')) {
    target.hash = location.hash;
    location.replace(target.href);
  }
}
