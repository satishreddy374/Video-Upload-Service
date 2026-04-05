import { body, ValidationChain } from 'express-validator';

export const registerValidator: ValidationChain[] = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .isLength({ min: 8, max: 128 })
    .withMessage('Password must be 8–128 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one digit'),
  body('firstName')
    .trim()
    .isLength({ min: 1, max: 64 })
    .withMessage('First name is required (max 64 chars)'),
  body('lastName')
    .trim()
    .isLength({ min: 1, max: 64 })
    .withMessage('Last name is required (max 64 chars)'),
  body('role')
    .optional()
    .isIn(['viewer', 'editor', 'admin'])
    .withMessage('Role must be: viewer, editor, or admin'),
];

export const loginValidator: ValidationChain[] = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
];

export const refreshValidator: ValidationChain[] = [
  body('refreshToken')
    .notEmpty()
    .isString()
    .withMessage('Refresh token is required'),
];
