/* Build a single self-contained HTML file (dist/play.html) by inlining
 * css/style.css and all js/*.js into index.html's body markup.
 * Used to publish the playable Claude Artifact. Run: node build_artifact.mjs */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const css = readFileSync('css/style.css', 'utf8');
const html = readFileSync('index.html', 'utf8');
let body = html.split('<body>')[1].split('</body>')[0];
body = body.replace(/<script src=[^>]+><\/script>\s*/g, '');   // drop external <script src>
const order = ['utils', 'audio', 'particles', 'cargo', 'background', 'game', 'main'];
const js = order.map((n) => `/* ===== ${n}.js ===== */\n` + readFileSync('js/' + n + '.js', 'utf8')).join('\n');
const out = `<style>\n${css}\n</style>\n${body.trim()}\n<script>\n${js}\n</script>\n`;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/play.html', out);
console.log('wrote dist/play.html', out.length, 'bytes');
