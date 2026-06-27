import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config.js';

const LOG_FILE = path.join(config.logsFolder, 'build.log');

function ensureLogDir() {
  if (!fs.existsSync(config.logsFolder)) {
    fs.mkdirSync(config.logsFolder, { recursive: true });
  }
}

/** Append a timestamped line to logs/build.log and mirror to console. */
export function log(message, meta = {}) {
  ensureLogDir();
  const timestamp = new Date().toISOString();
  const metaText =
    Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  const line = `[${timestamp}] ${message}${metaText}\n`;

  fs.appendFileSync(LOG_FILE, line, 'utf8');
  console.log(message, meta);
}

/** Log structured build lifecycle events. */
export function logBuildEvent({
  buildId,
  event,
  startTime,
  endTime,
  durationMs,
  error,
}) {
  log(`Build ${event}`, {
    buildId,
    startTime,
    endTime,
    durationMs,
    error: error || undefined,
  });
}

export function getLogFilePath() {
  return LOG_FILE;
}
