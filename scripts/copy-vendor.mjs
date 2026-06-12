import { copyFile, mkdir, access } from "node:fs/promises";
import { dirname, join } from "node:path";

const vendorFiles = [
  ["node_modules/pdf-lib/dist/pdf-lib.min.js", "vendor/pdf-lib.min.js"],
  ["node_modules/pdfjs-dist/build/pdf.min.mjs", "vendor/pdf.min.mjs"],
  ["node_modules/pdfjs-dist/build/pdf.worker.min.mjs", "vendor/pdf.worker.min.mjs"],
  ["node_modules/jspdf/dist/jspdf.umd.min.js", "vendor/jspdf.umd.min.js"],
  ["node_modules/html2canvas/dist/html2canvas.min.js", "vendor/html2canvas.min.js"],
  ["node_modules/mammoth/mammoth.browser.min.js", "vendor/mammoth.browser.min.js"],
  ["node_modules/xlsx/dist/xlsx.full.min.js", "vendor/xlsx.full.min.js"],
  ["node_modules/marked/marked.min.js", "vendor/marked.min.js"],
  ["node_modules/dompurify/dist/purify.min.js", "vendor/purify.min.js"],
  ["node_modules/jszip/dist/jszip.min.js", "vendor/jszip.min.js"]
];

async function assertInstalled() {
  try {
    await access("node_modules");
  } catch {
    throw new Error("Missing node_modules. Run npm install before npm run build.");
  }
}

await assertInstalled();
await mkdir("vendor", { recursive: true });

for (const [from, to] of vendorFiles) {
  await mkdir(dirname(to), { recursive: true });
  await copyFile(from, to);
  console.log(`Copied ${from} -> ${to}`);
}

console.log("DocShift vendor assets are ready.");
