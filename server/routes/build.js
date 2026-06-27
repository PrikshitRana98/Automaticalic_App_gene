import { Router } from 'express';
import { createBuild } from '../controllers/buildController.js';

const router = Router();

/** POST /build */
router.post('/', createBuild);

export default router;
