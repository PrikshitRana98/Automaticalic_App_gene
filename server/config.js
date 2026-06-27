import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const resolvePath = (value, fallback) =>
  path.resolve(__dirname, value || fallback);

export const config = {
  port: Number(process.env.PORT) || 5001,
  rnProjectPath: resolvePath(process.env.RN_PROJECT_PATH, '../myapp'),
  tempFolder: resolvePath(process.env.TEMP_FOLDER, './temp'),
  buildFolder: resolvePath(process.env.BUILD_FOLDER, './builds'),
  uploadsFolder: resolvePath(process.env.UPLOADS_FOLDER, './uploads'),
  logsFolder: resolvePath(process.env.LOGS_FOLDER, './logs'),
  buildTimeoutMs: Number(process.env.BUILD_TIMEOUT_MS) || 30 * 60 * 1000,
  debugApkRelativePath: 'android/app/build/outputs/apk/debug/app-debug.apk',
  clientDistPath: path.resolve(__dirname, '../client/dist'),
};
