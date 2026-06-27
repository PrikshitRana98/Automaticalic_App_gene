import { startBuild, getBuildStatus } from '../services/buildService.js';

/** POST /build — queue a new Android debug APK build. */
export async function createBuild(req, res) {
  try {
    const build = await startBuild();

    return res.status(202).json({
      success: true,
      buildId: build.buildId,
      status: build.status,
      message: 'Build started.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to start build.',
    });
  }
}

/** GET /status/:buildId — return current build status. */
export function getStatus(req, res) {
  const { buildId } = req.params;
  const build = getBuildStatus(buildId);

  if (!build) {
    return res.status(404).json({
      success: false,
      error: 'Build not found.',
    });
  }

  const payload = {
    success: build.status !== 'Failed',
    status: build.status,
    buildId: build.buildId,
  };

  if (build.status === 'Success') {
    payload.downloadUrl = build.downloadUrl;
  }

  if (build.status === 'Failed') {
    payload.error = build.error;
  }

  return res.json(payload);
}
