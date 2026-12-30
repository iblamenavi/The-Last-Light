import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { attachAssetRoutes } from './server/assetRoutes.ts';
import { attachCoopServer } from './server/coopServer.ts';
import { FirebaseIdTokenVerifier } from './server/firebaseAuth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, 'dist');
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '0.0.0.0';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

const authVerifier = new FirebaseIdTokenVerifier();
const httpServer = http.createServer(app);
const coopServer = attachCoopServer(httpServer, { authVerifier });
attachAssetRoutes(app, { authVerifier });

// Minimal public health endpoint — never exposes private room codes or player info
app.get('/api/coop/health', (_req, res) => {
  res.json(coopServer.getHealth());
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { maxAge: '1h', index: false }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/ws/')) {
      res.status(404).json({ error: 'Not found' });
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(503).send('Build output missing. Run `npm run build` before starting server.ts.');
  });
}

httpServer.listen(port, host, () => {
  console.log(`[coop-server] THE ABYSSAL SOUL listening on http://${host}:${port} (WS: /ws/coop)`);
});

const handleShutdown = () => {
  coopServer.shutdown();
  httpServer.close(() => {
    process.exit(0);
  });
};

process.on('SIGINT', handleShutdown);
process.on('SIGTERM', handleShutdown);
