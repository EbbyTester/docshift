export async function normalizePdfBytes(pdfDocument) {
  return pdfDocument.save({
    addDefaultPage: false,
    useObjectStreams: true,
    updateFieldAppearances: false
  });
}
