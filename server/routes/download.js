import path from 'node:path';
import fs from 'node:fs';
import { Router } from 'express';
import { config } from '../config.js';

const router = Router();

/** GET /download/:filename — stream a generated APK file. */
router.get('/:filename', (req, res) => {
  const { filename } = req.params;

  if (!/^BUILD-[A-Z0-9]{5}\.apk$/.test(filename)) {
    return res.status(400).json({
      success: false,
      error: 'Invalid APK filename.',
    });
  }

  const apkPath = path.join(config.buildFolder, filename);

  if (!fs.existsSync(apkPath)) {
    return res.status(404).json({
      success: false,
      error: 'APK file not found.',
    });
  }

  return res.download(apkPath, filename);
});

export default router;
