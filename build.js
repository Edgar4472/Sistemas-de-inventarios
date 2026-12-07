'use strict';
/*
 * Genera la interfaz en un solo archivo HTML (sin dependencias locales).
 *   dist/sistema-inventarios.html : documento completo, se abre con doble clic.
 *   dist/fragmento-publicacion.html: contenido sin <html>/<head>/<body>, para plataformas que ya los aportan.
 */
const fs = require('fs');
const path = require('path');

const raiz = __dirname;
const leer = (...p) => fs.readFileSync(path.join(raiz, ...p), 'utf8');

const html = leer('web', 'index.html');
const css = leer('web', 'styles.css');
const motor = leer('src', 'modelos.js');
const app = leer('web', 'app.js');

const enLinea = html
  .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${css}</style>`)
  .replace('<script src="../src/modelos.js"></script>', () => `<script>\n${motor}</script>`)
  .replace('<script src="app.js"></script>', () => `<script>\n${app}</script>`);

fs.mkdirSync(path.join(raiz, 'dist'), { recursive: true });
fs.writeFileSync(path.join(raiz, 'dist', 'sistema-inventarios.html'), enLinea);

const cuerpo = enLinea.match(/<body>([\s\S]*)<\/body>/)[1];
const titulo = enLinea.match(/<title>[\s\S]*?<\/title>/)[0];
const fuentes = enLinea.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/)[0];
const estilo = enLinea.match(/<style>[\s\S]*?<\/style>/)[0];
const fragmento = [
  '<meta name="claude:viewport-fit-sides" content="cover">',
  titulo,
  fuentes,
  estilo,
  cuerpo.trim(),
  ''
].join('\n');
fs.writeFileSync(path.join(raiz, 'dist', 'fragmento-publicacion.html'), fragmento);

console.log('Listo: dist/sistema-inventarios.html y dist/fragmento-publicacion.html');
