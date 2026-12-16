import { body } from 'express-validator';
import { sanitizeEmail, sanitizeString } from '../utils/sanitize.js';

export const loginValidation = [
  body('identifier').optional().isString().trim(),
  body('username').optional().isString().trim(),
  body().custom((value) => Boolean(value.identifier || value.username)).withMessage('Enter your email or username'),
  body('password').notEmpty().withMessage('Password is required'),
  body('otp').optional({ checkFalsy: true }).matches(/^\d{6}$/).withMessage('Enter the six-digit email code'),
];

export const setupValidation = [
  body('username').trim().isLength({ min: 3 }).withMessage('Username must be at least 3 characters'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('fullName').trim().notEmpty().withMessage('Full name is required'),
  body('email').isEmail().withMessage('Valid email is required').customSanitizer(sanitizeEmail),
];

export const emailValidation = [
  body('email').isEmail().withMessage('Valid email is required').customSanitizer(sanitizeEmail),
];

export const otpValidation = [
  body('email').isEmail().withMessage('Valid email is required').customSanitizer(sanitizeEmail),
  body('otp')
    .trim()
    .matches(/^\d{6}$/)
    .withMessage('OTP must be a 6-digit code'),
];

export const resetPasswordValidation = [
  body('token').trim().isLength({ min: 40, max: 100 }).withMessage('The reset link is invalid or incomplete'),
  body('newPassword').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
];

export const profileValidation = [
  body('userId').isInt().withMessage('Valid user ID is required'),
  body('fullName').optional().trim().customSanitizer((v) => sanitizeString(v, 120)),
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

export const messageValidation = [
  body('name').trim().notEmpty().withMessage('Name is required').customSanitizer((v) => sanitizeString(v, 120)),
  body('email').isEmail().withMessage('Valid email is required').customSanitizer(sanitizeEmail),
  body('subject').trim().notEmpty().withMessage('Subject is required').customSanitizer((v) => sanitizeString(v, 200)),
  body('message').trim().notEmpty().withMessage('Message is required').customSanitizer((v) => sanitizeString(v, 2000)),
];
