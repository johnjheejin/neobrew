export function matchesPage(local, live) {
  // Ignore only the Cloudflare additions observed at the body boundaries.
  const page = live
    .replace(/(<body\b[^>]*>)<a href="https:\/\/neobrew\.tmcowork\.com\/cdn-cgi\/content\?[^"]*"[^>]*><\/a>/, "$1")
    .replace(/<script>[^<]*__CF\$cv\$params[\s\S]*?<\/script>(?=<\/body>)/, "");
  return page.trim() === local.trim();
}
