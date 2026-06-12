export async function splitPdf(file) {
  const { PDFDocument } = window.PDFLib;
  const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  const zip = new window.JSZip();

  for (let index = 0; index < source.getPageCount(); index += 1) {
    const out = await PDFDocument.create();
    const [page] = await out.copyPages(source, [index]);
    out.addPage(page);
    zip.file(`page-${index + 1}.pdf`, await out.save());
  }

  return {
    blob: await zip.generateAsync({ type: "blob" }),
    filename: `${withoutExtension(file.name)}-split-pages.zip`
  };
}

function withoutExtension(name) {
  return name.replace(/\.[^.]+$/, "") || "document";
}
