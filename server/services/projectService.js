import path from 'node:path';
import fse from 'fs-extra';
import { config } from '../config.js';
import { log } from '../utils/logger.js';

const EXCLUDED_COPY_PATHS = new Set([
  'node_modules',
  '.git',
  'android/app/build',
  'android/build',
  'android/.gradle',
  'ios/build',
  'ios/Pods',
]);

const BUILD_ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates a unique build identifier, e.g. BUILD-8FHS2. */
export function generateBuildId() {
  let suffix = '';
  for (let i = 0; i < 5; i += 1) {
    suffix += BUILD_ID_CHARS[Math.floor(Math.random() * BUILD_ID_CHARS.length)];
  }
  return `BUILD-${suffix}`;
}

/** Verifies the source React Native project exists. */
export async function assertProjectExists() {
  const exists = await fse.pathExists(config.rnProjectPath);
  if (!exists) {
    throw new Error(
      `React Native project not found at ${config.rnProjectPath}. Set RN_PROJECT_PATH in .env.`,
    );
  }

  const packageJson = path.join(config.rnProjectPath, 'package.json');
  const hasPackageJson = await fse.pathExists(packageJson);
  if (!hasPackageJson) {
    throw new Error('Invalid React Native project: package.json not found.');
  }
}

/**
 * Copies the original myapp project into server/temp/<buildId>.
 * The original project is never modified.
 */
export async function copyProject(buildId) {
  await assertProjectExists();
  await fse.ensureDir(config.tempFolder);

  const destination = path.join(config.tempFolder, buildId);

  if (await fse.pathExists(destination)) {
    await fse.remove(destination);
  }

  log('Copying React Native project', { buildId, from: config.rnProjectPath });

  await fse.copy(config.rnProjectPath, destination, {
    filter: (src) => {
      const relative = path.relative(config.rnProjectPath, src);
      if (!relative) {
        return true;
      }

      const topLevel = relative.split(path.sep)[0];
      if (EXCLUDED_COPY_PATHS.has(topLevel)) {
        return false;
      }

      return !EXCLUDED_COPY_PATHS.has(relative);
    },
  });

  // Reuse node_modules from the original project (read-only copy; original is never modified).
  const sourceNodeModules = path.join(config.rnProjectPath, 'node_modules');
  const destNodeModules = path.join(destination, 'node_modules');
  if (
    !(await fse.pathExists(destNodeModules)) &&
    (await fse.pathExists(sourceNodeModules))
  ) {
    log('Copying node_modules from source project', { buildId });
    await fse.copy(sourceNodeModules, destNodeModules);
  }

  const gradlew = path.join(
    destination,
    'android',
    process.platform === 'win32' ? 'gradlew.bat' : 'gradlew',
  );
  if (await fse.pathExists(gradlew)) {
    await fse.chmod(gradlew, 0o755);
  }

  return destination;
}

/** Removes a temporary project copy after the build finishes. */
export async function deleteTempProject(buildId) {
  const tempPath = path.join(config.tempFolder, buildId);
  if (await fse.pathExists(tempPath)) {
    await fse.remove(tempPath);
    log('Temporary project removed', { buildId });
  }
}

export function getTempProjectPath(buildId) {
  return path.join(config.tempFolder, buildId);
}
