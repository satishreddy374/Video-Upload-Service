import { Router, RequestHandler } from 'express';
import { VideoController } from '../controllers/VideoController';
import { authenticate } from '../middlewares/authenticate';
import { authorize } from '../middlewares/authorize';
import { uploadRateLimiter } from '../middlewares/rateLimiter';
import { videoUploadMiddleware, handleMulterError } from '../middlewares/uploadMiddleware';
import {
  uploadVideoValidator,
  videoListValidator,
  videoIdParamValidator,
} from '../validators/videoValidators';
import { validate } from '../validators/validate';
import { UserRole } from '../types';

const router = Router();

router.use(authenticate);

router.get('/', videoListValidator, validate, VideoController.list);
router.get('/stats', VideoController.stats);
router.get('/:id', videoIdParamValidator, validate, VideoController.getById);

router.post(
  '/',
  authorize(UserRole.EDITOR) as RequestHandler,
  uploadRateLimiter,
  videoUploadMiddleware as RequestHandler,
  handleMulterError as unknown as RequestHandler,
  uploadVideoValidator,
  validate,
  VideoController.upload,
);

router.delete(
  '/:id',
  authorize(UserRole.EDITOR) as RequestHandler,
  videoIdParamValidator,
  validate,
  VideoController.delete,
);

export { router as videoRoutes };
