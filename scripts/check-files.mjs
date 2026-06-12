import { access } from "node:fs/promises";

const required = [
  "index.html",
  "privacy.html",
  "terms.html",
  "contact.html",
  "css/styles.css",
  "css/tools.css",
  "js/app.js",
  "js/converter.js",
  "js/merge.js",
  "js/split.js",
  "js/compress.js",
  "js/extract.js",
  "vendor/pdf-lib.min.js",
  "vendor/pdf.min.mjs",
  "vendor/pdf.worker.min.mjs",
  "vendor/jspdf.umd.min.js",
  "vendor/html2canvas.min.js",
  "vendor/mammoth.browser.min.js",
  "vendor/xlsx.full.min.js",
  "vendor/marked.min.js",
  "vendor/purify.min.js",
  "vendor/jszip.min.js",
  "vercel.json",
  "robots.txt",
  "sitemap.xml",
  "README.md"
];

const missing = [];

for (const file of required) {
  try {
    await access(file);
  } catch {
    missing.push(file);
  }
}

if (missing.length) {
  console.error(`Missing files:\n${missing.map((file) => `- ${file}`).join("\n")}`);
  process.exit(1);
}

console.log("All required DocShift files are present.");
