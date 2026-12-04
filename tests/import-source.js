const { pathToFileURL } = require('node:url');
const { resolve } = require('node:path');
// Keep native ES module semantics (including top-level await) in source imports.
// Playwright transpiles import() in CommonJS tests into require().
const load = new Function('url', 'return import(url)');
module.exports = relative => load(pathToFileURL(resolve(__dirname, relative)).href);
