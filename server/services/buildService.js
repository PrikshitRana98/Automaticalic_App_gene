import path from 'node:path';
import fse from 'fs-extra';
import { config } from '../config.js';
import { log, logBuildEvent } from '../utils/logger.js';
import {
  ensureDependencies,
  runGradleBuild,
  validateAndroidEnvironment,
} from './gradleService.js';
import {
  copyProject,
  deleteTempProject,
  generateBuildId,
} from './projectService.js';

/** @type {Map<string, object>} */
const builds = new Map();

export const STATUS = {
  QUEUED: 'Queued',
  BUILDING: 'Building',
  SUCCESS: 'Success',
  FAILED: 'Failed',
};

function setBuildStatus(buildId, updates) {
  const current = builds.get(buildId);
  if (!current) {
    return null;
  }

  const next = { ...current, ...updates, updatedAt: Date.now() };
  builds.set(buildId, next);
  return next;
}

export function getBuildStatus(buildId) {
  return builds.get(buildId) ?? null;
}

/** Starts the APK build pipeline asynchronously. */
export async function startBuild() {
  const buildId = generateBuildId();
  const startTime = new Date().toISOString();

  builds.set(buildId, {
    buildId,
    status: STATUS.QUEUED,
    startTime,
    endTime: null,
    durationMs: null,
    error: null,
    downloadUrl: null,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });

  logBuildEvent({ buildId, event: 'queued', startTime });

  runBuildPipeline(buildId, startTime).catch((error) => {
    log('Unhandled build pipeline error', { buildId, error: error.message });
  });

  return getBuildStatus(buildId);
}

/** Full build workflow from project copy to APK storage. */
async function runBuildPipeline(buildId, startTime) {
  const startedAt = Date.now();
  let projectPath = null;

  try {
    validateAndroidEnvironment();
    setBuildStatus(buildId, { status: STATUS.BUILDING });

    projectPath = await copyProject(buildId);
    await ensureDependencies(projectPath);
    await runGradleBuild(projectPath, buildId);

    const sourceApk = path.join(projectPath, config.debugApkRelativePath);
    const apkExists = await fse.pathExists(sourceApk);
    if (!apkExists) {
      throw new Error('APK not found after Gradle build.');
    }

    await fse.ensureDir(config.buildFolder);
    const destinationApk = path.join(config.buildFolder, `${buildId}.apk`);
    await fse.copy(sourceApk, destinationApk);

    const endTime = new Date().toISOString();
    const durationMs = Date.now() - startedAt;

    setBuildStatus(buildId, {
      status: STATUS.SUCCESS,
      endTime,
      durationMs,
      downloadUrl: `/download/${buildId}.apk`,
      error: null,
    });

    logBuildEvent({
      buildId,
      event: 'success',
      startTime,
      endTime,
      durationMs,
    });
  } catch (error) {
    const endTime = new Date().toISOString();
    const durationMs = Date.now() - startedAt;
    const message = normalizeErrorMessage(error);

    setBuildStatus(buildId, {
      status: STATUS.FAILED,
      endTime,
      durationMs,
      error: message,
    });

    logBuildEvent({
      buildId,
      event: 'failed',
      startTime,
      endTime,
      durationMs,
      error: message,
    });
  } finally {
    await deleteTempProject(buildId);
  }
}

function normalizeErrorMessage(error) {
  const message = error?.message || 'Build failed unexpectedly.';

  if (/no space left on device/i.test(message)) {
    return 'Disk is full. Free storage space and try again.';
  }

  if (/ANDROID_HOME|ANDROID_SDK_ROOT|SDK location not found/i.test(message)) {
    return 'Android SDK not found. Set ANDROID_HOME or ANDROID_SDK_ROOT.';
  }

  if (/JAVA_HOME|Could not find.*Java|Command not found: java/i.test(message)) {
    return 'Java JDK not found. Install JDK 17+ and configure JAVA_HOME.';
  }

  if (/Gradle wrapper not found|Gradle build failed/i.test(message)) {
    return 'Gradle build failed.';
  }

  if (/Build timeout/i.test(message)) {
    return 'Build timeout exceeded.';
  }

  if (/Permission denied/i.test(message)) {
    return 'Permission denied while running build commands.';
  }

  if (/APK not found/i.test(message)) {
    return 'APK not found after build.';
  }

  if (/React Native project not found/i.test(message)) {
    return 'React Native project not found.';
  }

  return message;
}
