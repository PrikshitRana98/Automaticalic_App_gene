import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import buildRoutes from './routes/build.js';
import downloadRoutes from './routes/download.js';
import { getStatus } from './controllers/buildController.js';
import { log } from './utils/logger.js';

const app = express();

app.use(cors());
app.use(express.json());

[config.tempFolder, config.buildFolder, config.uploadsFolder, config.logsFolder].forEach(
  (folder) => {
    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
    }
  },
);

app.get('/health', (_req, res) => {
  const rnExists = fs.existsSync(config.rnProjectPath);
  res.json({
    success: true,
    rnProjectPath: config.rnProjectPath,
    rnProjectExists: rnExists,
  });
});

app.use('/build', buildRoutes);
app.get('/status/:buildId', getStatus);
app.use('/download', downloadRoutes);

if (fs.existsSync(config.clientDistPath)) {
  app.use(express.static(config.clientDistPath));
  app.get(/^(?!\/(build|status|download|health)).*/, (_req, res) => {
    res.sendFile(path.join(config.clientDistPath, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  log('Unhandled server error', { error: err.message });
  res.status(500).json({
    success: false,
    error: err.message || 'Internal server error.',
  });
});

app.listen(config.port, () => {
  log(`APK Generator server listening on port ${config.port}`);
  log('React Native source project', { path: config.rnProjectPath });
});
