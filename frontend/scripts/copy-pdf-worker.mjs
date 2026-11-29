// Copies pdf.js's worker from node_modules to public/ so the library reader (components/library/PdfReader.tsx) loads it
// as a plain same-origin file (CSP worker-src 'self'). Runs before `npm run dev` and `npm run build`; the copy is
// git-ignored and always matches the installed pdfjs-dist version.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(root, 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.min.mjs');
const target = join(root, 'public', 'pdfjs', 'pdf.worker.min.mjs');

if (!existsSync(source)) {
    console.warn('copy-pdf-worker: pdfjs-dist is not installed; the library reader will offer downloads only.');
    process.exit(0);
}
mkdirSync(dirname(target), { recursive: true });
copyFileSync(source, target);
console.log('copy-pdf-worker: public/pdfjs/pdf.worker.min.mjs updated');
