// GitHub Pages uses only the browser runtime. The room gateway runs on the VJ laptop.
const fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(__dirname, '..'),
  out = path.join(root, 'output', 'pages');
fs.mkdirSync(out, { recursive: true });
fs.mkdirSync(path.join(out, 'resonance'), { recursive: true });
for (const name of [
  'signal.js',
  'transients.js',
  'transitions.js',
  'materials.js',
  'visual.js',
  'research.html',
])
  fs.copyFileSync(path.join(root, name), path.join(out, name));
fs.cpSync(path.join(root, 'assets'), path.join(out, 'assets'), { recursive: true });
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const [, name] of index.matchAll(/(?:src|href)="(resonance\/[\w.-]+)"/g))
  fs.copyFileSync(path.join(root, name), path.join(out, name));
const entry = index.replace(
  '<head>',
  '<head>\n<script>if (!location.search) history.replaceState(null, "", "?resonance");</script>',
);
fs.writeFileSync(path.join(out, 'index.html'), entry);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log('Static demo built in output/pages');
