import { body, query, param, ValidationChain } from 'express-validator';

export const uploadVideoValidator: ValidationChain[] = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 256 })
    .withMessage('Title is required (max 256 characters)'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 2048 })
    .withMessage('Description must be under 2048 characters'),
];

export const videoListValidator: ValidationChain[] = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .toInt()
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .toInt()
    .withMessage('Limit must be between 1 and 100'),
  query('status')
    .optional()
    .isIn(['uploading', 'pending', 'processing', 'completed', 'failed'])
    .withMessage('Invalid status filter'),
  query('sensitivity')
    .optional()
    .isIn(['safe', 'flagged', 'unanalyzed'])
    .withMessage('Invalid sensitivity filter'),
  query('sortBy')
    .optional()
    .isIn(['createdAt', 'title', 'fileSize', 'viewCount'])
    .withMessage('Invalid sort field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('sortOrder must be asc or desc'),
  query('dateFrom')
    .optional()
    .isISO8601()
    .toDate()
    .withMessage('dateFrom must be a valid ISO 8601 date'),
  query('dateTo')
    .optional()
    .isISO8601()
    .toDate()
    .withMessage('dateTo must be a valid ISO 8601 date'),
  query('search')
    .optional()
    .trim()
    .isLength({ max: 256 })
    .withMessage('Search query too long'),
];

export const videoIdParamValidator: ValidationChain[] = [
  param('id')
    .isMongoId()
    .withMessage('Invalid video ID'),
];
