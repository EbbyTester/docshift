export async function mergePdfs(files) {
  const { PDFDocument } = window.PDFLib;
  const merged = await PDFDocument.create();

  for (const file of files) {
    const source = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
    const pages = await merged.copyPages(source, source.getPageIndices());
    pages.forEach((page) => merged.addPage(page));
  }

  return {
    blob: new Blob([await merged.save()], { type: "application/pdf" }),
    filename: "docshift-merged.pdf"
  };
}
