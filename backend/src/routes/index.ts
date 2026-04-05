import { Router } from 'express';
import { authRoutes } from './authRoutes';
import { videoRoutes } from './videoRoutes';
import { streamRoutes } from './streamRoutes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/videos', videoRoutes);
router.use('/stream', streamRoutes);

export { router as apiRoutes };
