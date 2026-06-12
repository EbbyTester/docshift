# DocShift

DocShift is a production-ready static document conversion website. It runs entirely in the browser with no backend, database, authentication, uploads, or cloud storage.

## Features

- DOCX to PDF
- XLSX to PDF
- TXT to PDF
- HTML to PDF
- Markdown to PDF
- PDF to Text with PDF.js
- PDF to HTML
- PDF to Markdown
- Merge PDFs
- Split PDFs
- Rotate PDFs
- Extract PDF pages
- JPG, PNG, and WebP to PDF

## Privacy and security

- Files are processed locally with browser APIs.
- Document contents are not uploaded or sent to analytics.
- Vendor libraries are self-hosted from `vendor/`.
- `vercel.json` applies CSP, referrer, frame, MIME, and permissions headers.
- The CSP sets `connect-src 'none'` so application scripts cannot make network requests in production.

## Limits

- Maximum file size: 10 MB
- Maximum files per batch: 5
- Maximum batch size: 25 MB

## Local development

Install dependencies and copy browser bundles into `vendor/`:

```bash
npm install
npm run build
```

Run a local static server:

```bash
npm run dev
```

Open the served URL in a browser. Directly opening `index.html` is not recommended because PDF.js uses a module worker.

## Deploying to Vercel

This project is static and deployable on Vercel.

1. Push the repository to GitHub, GitLab, or Bitbucket.
2. Import it into Vercel.
3. Use `npm run build` as the build command.
4. Leave the output directory as the project root.

Vercel will install dependencies, run the build command, copy libraries into `vendor/`, and serve the static files with the headers in `vercel.json`.

## Conversion fidelity

Browser-only conversion is intentionally privacy-preserving, but some formats cannot be reproduced perfectly without native rendering engines. DOCX and XLSX conversions preserve practical text and table content. Complex layout, embedded objects, tracked changes, macros, and advanced print styling may differ from office-suite output.
