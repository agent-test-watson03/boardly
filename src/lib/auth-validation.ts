import bcrypt from 'bcryptjs';
import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().email().max(254);

const passwordSchema = z
  .string()
  .min(12)
  .max(1024)
  .refine((password) => !bcrypt.truncates(password), {
    message: 'Password exceeds the maximum supported length.',
  });

export const registrationSchema = z.object({
  fullName: z.string().trim().min(1).max(100),
  email: emailSchema,
  password: passwordSchema,
  termsAccepted: z.boolean().refine((accepted) => accepted, {
    message: 'You must accept the terms and conditions.',
  }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string()
    .min(1)
    .max(1024)
    .refine((password) => !bcrypt.truncates(password), {
      message: 'Password exceeds the maximum supported length.',
    }),
});

const passwordResetTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const requestPasswordResetSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: passwordResetTokenSchema,
  password: passwordSchema,
});

export const validatePasswordResetTokenSchema = z.object({
  token: passwordResetTokenSchema,
});
