/* Build a single self-contained HTML file (dist/play.html) by inlining the
 * stylesheet and all scripts (Three.js UMD + game) into index.html's body.
 * Used to publish the playable Claude Artifact. Run: node build_artifact.mjs */
import { readFileSync, writeFileSync, mkdirSync } from 'fs';

const css = readFileSync('css/style.css', 'utf8');
const html = readFileSync('index.html', 'utf8');
let body = html.split('<body>')[1].split('</body>')[0];
body = body.replace(/<script src=[^>]+><\/script>\s*/g, '');   // strip external <script src>

// inline in load order
const files = ['vendor/three.min.js', 'js/utils.js', 'js/audio.js', 'js3d/game3d.js'];
const js = files.map((f) => `/* ===== ${f} ===== */\n` + readFileSync(f, 'utf8')).join('\n;\n');

const out = `<style>\n${css}\n</style>\n${body.trim()}\n<script>\n${js}\n</script>\n`;
mkdirSync('dist', { recursive: true });
writeFileSync('dist/play.html', out);
console.log('wrote dist/play.html', (out.length / 1024 | 0), 'KB');
