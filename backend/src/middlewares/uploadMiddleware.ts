import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import fs from 'fs';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

const ALLOWED_MIME_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/ogg',
  'video/quicktime',
  'video/x-msvideo',
  'video/x-matroska',
  'video/mpeg',
]);

const ALLOWED_EXTENSIONS = new Set(['.mp4', '.webm', '.ogv', '.mov', '.avi', '.mkv', '.mpeg', '.mpg']);

const TEMP_UPLOAD_DIR = path.join(env.UPLOADS_DIR, 'temp');

if (!fs.existsSync(TEMP_UPLOAD_DIR)) {
  fs.mkdirSync(TEMP_UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, TEMP_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${uuidv4()}${ext}`);
  },
});

function fileFilter(_req: Request, file: Express.Multer.File, cb: FileFilterCallback): void {
  const ext = path.extname(file.originalname).toLowerCase();

  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    cb(
      new ApiError(
        415,
        `Unsupported file type: ${file.mimetype}. Allowed: ${[...ALLOWED_EXTENSIONS].join(', ')}`,
      ),
    );
    return;
  }

  cb(null, true);
}

export const videoUploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
  },
}).single('video');

export function handleMulterError(
  err: Error,
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      next(new ApiError(413, `File too large. Maximum size: ${env.MAX_FILE_SIZE_MB}MB`));
      return;
    }
    next(new ApiError(400, `Upload error: ${err.message}`));
    return;
  }
  next(err);
}
