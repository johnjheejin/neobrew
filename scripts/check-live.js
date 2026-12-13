import { readFile, readdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";

const origin = process.argv[2] || "https://neobrew.tmcowork.com";
const files = await readdir(new URL("../public/", import.meta.url));
async function check(filename) {
  const path = filename === "index.html" ? "" : filename;
  const response = await fetch(`${origin}/${path}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) return false;
  const live = Buffer.from(await response.arrayBuffer());
  const local = await readFile(new URL(`../public/${filename}`, import.meta.url));
  // Cloudflare may inject elements just inside <body> and </body>.
  if (!path) {
    const [head, body] = local.toString().split(/<body[^>]*>/);
    return live.includes(head.trim()) && live.includes(body.split("</body>")[0].trim());
  }
  return live.equals(local);
}

for (let attempt = 1; attempt <= 4; attempt++) {
  const results = await Promise.all(files.map(check));
  const mismatches = files.filter((_, i) => !results[i]);
  if (!mismatches.length) {
    console.log(`Verified ${origin} against ${files.length} local files.`);
    break;
  }
  if (attempt === 4) throw new Error(`Production mismatch: ${mismatches.join(", ")}`);
  await delay(5000);
}
