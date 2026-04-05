import { Router } from 'express';
import { StreamController } from '../controllers/StreamController';
import { authenticate } from '../middlewares/authenticate';
import { videoIdParamValidator } from '../validators/videoValidators';
import { validate } from '../validators/validate';

const router = Router();

router.use(authenticate);

// GET /stream/:id — byte-range streaming endpoint
router.get('/:id', videoIdParamValidator, validate, StreamController.stream);

// GET /stream/:id/thumbnail — thumbnail image
router.get('/:id/thumbnail', videoIdParamValidator, validate, StreamController.thumbnail);

export { router as streamRoutes };
