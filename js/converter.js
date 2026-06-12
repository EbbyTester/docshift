import { mergePdfs } from "./merge.js";
import { splitPdf } from "./split.js";
import { extractPages } from "./extract.js";
import { normalizePdfBytes } from "./compress.js";

const A4 = { width: 595.28, height: 841.89 };
let pdfjsPromise;

export const tools = [
  { id: "docx-pdf", title: "DOCX to PDF", type: "Office", accept: ".docx", multiple: false, note: "Converts text and basic document structure." },
  { id: "xlsx-pdf", title: "XLSX to PDF", type: "Office", accept: ".xlsx,.xls", multiple: false, note: "Renders workbook rows into PDF tables." },
  { id: "txt-pdf", title: "TXT to PDF", type: "Text", accept: ".txt,text/plain", multiple: false, note: "Preserves plain text line breaks." },
  { id: "html-pdf", title: "HTML to PDF", type: "Web", accept: ".html,.htm,text/html", multiple: false, note: "Sanitizes and captures local HTML." },
  { id: "md-pdf", title: "Markdown to PDF", type: "Text", accept: ".md,.markdown,text/markdown,text/plain", multiple: false, note: "Converts Markdown to a styled PDF." },
  { id: "pdf-text", title: "PDF to Text", type: "PDF", accept: ".pdf,application/pdf", multiple: false, note: "Extracts selectable text using PDF.js." },
  { id: "pdf-html", title: "PDF to HTML", type: "PDF", accept: ".pdf,application/pdf", multiple: false, note: "Exports text content as semantic HTML." },
  { id: "pdf-md", title: "PDF to Markdown", type: "PDF", accept: ".pdf,application/pdf", multiple: false, note: "Creates Markdown from extracted text." },
  { id: "merge-pdf", title: "Merge PDFs", type: "PDF", accept: ".pdf,application/pdf", multiple: true, note: "Combines up to five PDFs." },
  { id: "split-pdf", title: "Split PDF", type: "PDF", accept: ".pdf,application/pdf", multiple: false, note: "Downloads each page in a ZIP." },
  { id: "rotate-pdf", title: "Rotate PDF", type: "PDF", accept: ".pdf,application/pdf", multiple: false, note: "Rotates all pages clockwise." },
  { id: "extract-pdf", title: "Extract Pages", type: "PDF", accept: ".pdf,application/pdf", multiple: false, note: "Exports selected page ranges." },
  { id: "image-pdf", title: "Image to PDF", type: "Images", accept: ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp", multiple: true, note: "Creates a PDF from JPG, PNG, and WebP files." }
];

export async function convertFiles(toolId, files, options = {}, onProgress = () => {}) {
  onProgress(8, "Preparing");

  switch (toolId) {
    case "docx-pdf":
      return [await docxToPdf(files[0], onProgress)];
    case "xlsx-pdf":
      return [await xlsxToPdf(files[0], onProgress)];
    case "txt-pdf":
      return [await textToPdf(files[0], onProgress)];
    case "html-pdf":
      return [await htmlToPdf(await files[0].text(), `${baseName(files[0].name)}.pdf`, onProgress)];
    case "md-pdf":
      return [await markdownToPdf(files[0], onProgress)];
    case "pdf-text":
      return [await pdfToText(files[0], onProgress)];
    case "pdf-html":
      return [await pdfToHtml(files[0], onProgress)];
    case "pdf-md":
      return [await pdfToMarkdown(files[0], onProgress)];
    case "merge-pdf":
      if (files.length < 2) throw new Error("Choose at least two PDFs to merge.");
      onProgress(35, "Merging PDFs");
      return [await mergePdfs(files)];
    case "split-pdf":
      onProgress(35, "Splitting PDF");
      return [await splitPdf(files[0])];
    case "rotate-pdf":
      return [await rotatePdf(files[0], onProgress)];
    case "extract-pdf":
      return [await extractPages(files[0], options.pageRanges || "")];
    case "image-pdf":
      return [await imagesToPdf(files, onProgress)];
    default:
      throw new Error("Choose a supported conversion tool.");
  }
}

async function docxToPdf(file, onProgress) {
  onProgress(25, "Reading DOCX");
  const result = await window.mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
  const html = `<article class="docshift-render">${result.value}</article>`;
  return htmlToPdf(html, `${baseName(file.name)}.pdf`, onProgress);
}

async function xlsxToPdf(file, onProgress) {
  onProgress(25, "Reading workbook");
  const workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sections = workbook.SheetNames.map((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false });
    const tableRows = rows.slice(0, 160).map((row) => `<tr>${row.slice(0, 10).map((cell) => `<td>${escapeHtml(String(cell ?? ""))}</td>`).join("")}</tr>`).join("");
    return `<h2>${escapeHtml(sheetName)}</h2><table>${tableRows}</table>`;
  }).join("");

  return htmlToPdf(`<article class="docshift-render workbook">${sections}</article>`, `${baseName(file.name)}.pdf`, onProgress);
}

async function textToPdf(file, onProgress) {
  const text = await file.text();
  const html = `<article class="docshift-render"><pre>${escapeHtml(text)}</pre></article>`;
  return htmlToPdf(html, `${baseName(file.name)}.pdf`, onProgress);
}

async function markdownToPdf(file, onProgress) {
  const unsafe = window.marked.parse(await file.text(), { async: false, mangle: false, headerIds: false });
  const clean = window.DOMPurify.sanitize(unsafe, { USE_PROFILES: { html: true } });
  return htmlToPdf(`<article class="docshift-render">${clean}</article>`, `${baseName(file.name)}.pdf`, onProgress);
}

async function htmlToPdf(html, filename, onProgress) {
  onProgress(45, "Rendering document");
  const container = document.createElement("div");
  container.className = "render-host";
  container.innerHTML = window.DOMPurify ? window.DOMPurify.sanitize(html, { USE_PROFILES: { html: true } }) : html;
  document.body.appendChild(container);

  try {
    const canvas = await window.html2canvas(container, { backgroundColor: "#ffffff", scale: 2, useCORS: false });
    const pdf = new window.jspdf.jsPDF({ unit: "pt", format: "a4", compress: true });
    const imgData = canvas.toDataURL("image/jpeg", 0.92);
    const imgWidth = A4.width;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let heightLeft = imgHeight;
    let position = 0;

    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
    heightLeft -= A4.height;
    while (heightLeft > 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
      heightLeft -= A4.height;
    }

    onProgress(90, "Creating PDF");
    return { blob: pdf.output("blob"), filename };
  } finally {
    container.remove();
  }
}

async function pdfToText(file, onProgress) {
  const pages = await extractPdfText(file, onProgress);
  return {
    blob: new Blob([pages.map((page) => `Page ${page.page}\n\n${page.text}`).join("\n\n")], { type: "text/plain" }),
    filename: `${baseName(file.name)}.txt`
  };
}

async function pdfToHtml(file, onProgress) {
  const pages = await extractPdfText(file, onProgress);
  const body = pages.map((page) => `<section><h2>Page ${page.page}</h2><p>${escapeHtml(page.text).replace(/\n{2,}/g, "</p><p>").replace(/\n/g, "<br>")}</p></section>`).join("\n");
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(baseName(file.name))}</title></head><body>${body}</body></html>`;
  return {
    blob: new Blob([html], { type: "text/html" }),
    filename: `${baseName(file.name)}.html`
  };
}

async function pdfToMarkdown(file, onProgress) {
  const pages = await extractPdfText(file, onProgress);
  const markdown = pages.map((page) => `## Page ${page.page}\n\n${page.text.trim()}`).join("\n\n");
  return {
    blob: new Blob([markdown], { type: "text/markdown" }),
    filename: `${baseName(file.name)}.md`
  };
}

async function extractPdfText(file, onProgress) {
  const pdfjs = await loadPdfJs();
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), useWorkerFetch: false }).promise;
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    onProgress(15 + Math.round((pageNumber / pdf.numPages) * 70), `Reading page ${pageNumber}`);
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();
    const text = content.items.map((item) => item.str).join(" ").replace(/\s+/g, " ").trim();
    pages.push({ page: pageNumber, text });
  }

  return pages;
}

async function rotatePdf(file, onProgress) {
  const { PDFDocument, degrees } = window.PDFLib;
  onProgress(30, "Loading PDF");
  const pdf = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  pdf.getPages().forEach((page) => {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + 90) % 360));
  });

  return {
    blob: new Blob([await normalizePdfBytes(pdf)], { type: "application/pdf" }),
    filename: `${baseName(file.name)}-rotated.pdf`
  };
}

async function imagesToPdf(files, onProgress) {
  const { PDFDocument } = window.PDFLib;
  const pdf = await PDFDocument.create();

  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    onProgress(20 + Math.round((index / files.length) * 60), `Adding ${file.name}`);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const image = file.type === "image/png" ? await pdf.embedPng(bytes) : await embedJpgCompatible(pdf, file, bytes);
    const page = pdf.addPage([A4.width, A4.height]);
    const fit = image.scaleToFit(A4.width - 72, A4.height - 72);
    page.drawImage(image, {
      x: (A4.width - fit.width) / 2,
      y: (A4.height - fit.height) / 2,
      width: fit.width,
      height: fit.height
    });
  }

  return {
    blob: new Blob([await normalizePdfBytes(pdf)], { type: "application/pdf" }),
    filename: files.length === 1 ? `${baseName(files[0].name)}.pdf` : "docshift-images.pdf"
  };
}

async function embedJpgCompatible(pdf, file, bytes) {
  if (file.type === "image/jpeg") {
    return pdf.embedJpg(bytes);
  }

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0);
  const jpegBytes = await new Promise((resolve) => {
    canvas.toBlob(async (blob) => resolve(new Uint8Array(await blob.arrayBuffer())), "image/jpeg", 0.92);
  });
  return pdf.embedJpg(jpegBytes);
}

async function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("../vendor/pdf.min.mjs").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("../vendor/pdf.worker.min.mjs", import.meta.url).href;
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

function baseName(name) {
  return (name || "document").replace(/\.[^.]+$/, "") || "document";
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;"
  })[char]);
}
