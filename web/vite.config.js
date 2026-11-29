import { defineConfig } from 'vite';

// Vite's dev and preview servers label *.gz files Content-Encoding: gzip, so browsers unzip
// them and the reader's integrity checks fail. Send the raw bytes, as GitHub Pages does.
function rawGzip(req, res, next) {
  if (!new URL(req.url, 'http://localhost').pathname.endsWith('.gz')) return next();
  // Skip 304s so browsers replace any copy cached with the wrong encoding.
  delete req.headers['if-none-match'];
  const writeHead = res.writeHead;
  res.writeHead = function (status, ...rest) {
    for (const headers of rest) {
      if (headers && typeof headers === 'object') {
        delete headers['Content-Encoding'];
        headers['Content-Type'] = 'application/gzip';
      }
    }
    this.removeHeader('Content-Encoding');
    this.setHeader('Content-Type', 'application/gzip');
    return writeHead.call(this, status, ...rest);
  };
  next();
}

export default defineConfig({
  root: '.',
  publicDir: 'public',
  base: process.env.WEB_BASE || '/',
  plugins: [{
    name: 'raw-gzip',
    configureServer(server) { server.middlewares.use(rawGzip); },
    configurePreviewServer(server) { server.middlewares.use(rawGzip); }
  }],
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  server: {
    port: 5173,
    strictPort: true
  },
  preview: {
    port: 4173,
    strictPort: true
  }
});
