import 'dotenv/config';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerSocketHandlers } from './socketHandlers.js';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '../../shared/types.js';
import os from 'os';
import QRCode from 'qrcode';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '3001', 10);

const app = express();
app.use(cors());

// Serve client build in production
const clientDist = path.join(__dirname, '../../client/dist');
app.use(express.static(clientDist));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// LAN info endpoint — returns network URL + QR code data URL
app.get('/api/lan-info', async (_req, res) => {
  const localIP = getLocalIP();
  const url = localIP ? `http://${localIP}:${PORT}` : `http://localhost:${PORT}`;
  try {
    const qrDataUrl = await QRCode.toDataURL(url, {
      width: 256,
      margin: 1,
      color: { dark: '#4ecdc4', light: '#1a1a2e' },
    });
    res.json({ url, qrDataUrl });
  } catch {
    res.json({ url, qrDataUrl: null });
  }
});

// SPA fallback
app.get('*', (_req, res) => {
  res.sendFile(path.join(clientDist, 'index.html'));
});

const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: '*' },
});

registerSocketHandlers(io);

httpServer.listen(PORT, '0.0.0.0', () => {
  const localIP = getLocalIP();
  console.log(`\n  🎵 Si Me Suena server running!`);
  console.log(`  ➜ Local:   http://localhost:${PORT}`);
  if (localIP) {
    console.log(`  ➜ Network: http://${localIP}:${PORT}`);
  }
  console.log();
});

function getLocalIP(): string | null {
  const interfaces = os.networkInterfaces();
  for (const iface of Object.values(interfaces)) {
    if (!iface) continue;
    for (const info of iface) {
      if (info.family === 'IPv4' && !info.internal) {
        return info.address;
      }
    }
  }
  return null;
}
