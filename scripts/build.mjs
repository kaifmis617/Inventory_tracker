// Builds the deployable site into dist/.
// The app is a single self-contained HTML file, so "building" means copying it and stamping the version.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const sha = (process.env.GITHUB_SHA || 'local').slice(0, 7);
const when = new Date().toISOString();
let html = readFileSync('src/index.html', 'utf8');
html = html.replace('<head>', `<head>\n<meta name="build" content="${sha} ${when}">`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
writeFileSync('dist/404.html', html);
writeFileSync('dist/version.json', JSON.stringify({ commit: sha, builtAt: when }, null, 2));
console.log(`✓ Built dist/ (commit ${sha})`);
