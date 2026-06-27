import { spawn } from 'node:child_process';
import path from 'node:path';
import fse from 'fs-extra';
import { config } from '../config.js';
import { log } from '../utils/logger.js';

/** Runs npm install in the copied project when node_modules is missing. */
export async function ensureDependencies(projectPath) {
  const nodeModulesPath = path.join(projectPath, 'node_modules');
  if (await fse.pathExists(nodeModulesPath)) {
    log('node_modules already present, skipping npm install', { projectPath });
    return;
  }

  log('Running npm install', { projectPath });

  await runCommand('npm', ['install', '--prefer-offline', '--no-audit', '--no-fund'], {
    cwd: projectPath,
    label: 'npm install',
  });
}

/** Executes Gradle assembleDebug inside the copied project's android folder. */
export async function runGradleBuild(projectPath, buildId) {
  const androidDir = path.join(projectPath, 'android');
  const gradlewName = process.platform === 'win32' ? 'gradlew.bat' : 'gradlew';
  const gradlewPath = path.join(androidDir, gradlewName);

  if (!(await fse.pathExists(gradlewPath))) {
    throw new Error('Gradle wrapper not found. Ensure android/gradlew exists in the React Native project.');
  }

  await fse.chmod(gradlewPath, 0o755);

  log('Starting Gradle assembleDebug', { buildId, androidDir });

  await runCommand(gradlewPath, ['assembleDebug'], {
    cwd: androidDir,
    label: 'gradle assembleDebug',
    buildId,
    timeoutMs: config.buildTimeoutMs,
  });
}

/** Spawns a child process and streams stdout/stderr without buffer limits. */
function runCommand(command, args, options = {}) {
  const { cwd, label, buildId, timeoutMs = config.buildTimeoutMs } = options;
  const outputLines = [];

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      shell: false,
      env: process.env,
    });

    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        child.kill('SIGTERM');
        reject(new Error(`Build timeout: ${label} exceeded ${timeoutMs}ms.`));
      }
    }, timeoutMs);

    const forwardOutput = (chunk) => {
      const text = chunk.toString();
      text
        .split(/\r?\n/)
        .filter(Boolean)
        .forEach((line) => {
          outputLines.push(line);
          log(`${label}: ${line}`, { buildId });
        });
    };

    child.stdout.on('data', forwardOutput);
    child.stderr.on('data', forwardOutput);

    child.on('error', (error) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);

      if (error.code === 'ENOENT') {
        reject(new Error(`Command not found: ${command}. Check Java, Android SDK, and Gradle setup.`));
        return;
      }

      if (error.code === 'EACCES') {
        reject(new Error(`Permission denied while running: ${command}`));
        return;
      }

      reject(error);
    });

    child.on('close', (code) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timeout);

      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(extractFailureMessage(outputLines, label)));
    });
  });
}

function extractFailureMessage(lines, label) {
  const joined = lines.join('\n');

  if (/no space left on device/i.test(joined)) {
    return 'Disk is full. Free storage space and try again.';
  }

  const whatWentWrong = lines.findIndex((line) => /^\* What went wrong:/i.test(line.trim()));
  if (whatWentWrong !== -1) {
    const detail = lines
      .slice(whatWentWrong + 1, whatWentWrong + 4)
      .map((line) => line.trim().replace(/^>\s*/, ''))
      .filter((line) => line && !line.startsWith('*'))
      .join(' ');
    if (detail) {
      return `Gradle build failed: ${detail}`;
    }
  }

  return `Gradle build failed during ${label}.`;
}

/** Validates common Android toolchain environment variables. */
export function validateAndroidEnvironment() {
  if (!process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT) {
    throw new Error('Android SDK not found. Set ANDROID_HOME or ANDROID_SDK_ROOT.');
  }
}
