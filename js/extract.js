export function parsePageRanges(input, pageCount) {
  const value = input.trim();
  if (!value) {
    return [...Array(pageCount).keys()];
  }

  const pages = new Set();
  for (const part of value.split(",")) {
    const token = part.trim();
    if (!token) continue;
    const match = token.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) {
      throw new Error("Use page numbers like 1-3, 5, 8.");
    }

    const start = Number(match[1]);
    const end = Number(match[2] || match[1]);
    if (start < 1 || end < start || end > pageCount) {
      throw new Error(`Page range must be between 1 and ${pageCount}.`);
    }

    for (let page = start; page <= end; page += 1) {
      pages.add(page - 1);
    }
  }

  return [...pages].sort((a, b) => a - b);
}

export async function extractPages(file, ranges) {
  const { PDFDocument } = window.PDFLib;
  const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  const indices = parsePageRanges(ranges, source.getPageCount());
  const out = await PDFDocument.create();
  const pages = await out.copyPages(source, indices);
  pages.forEach((page) => out.addPage(page));

  return {
    blob: new Blob([await out.save()], { type: "application/pdf" }),
    filename: `${withoutExtension(file.name)}-pages.pdf`
  };
}

function withoutExtension(name) {
  return name.replace(/\.[^.]+$/, "") || "document";
}
