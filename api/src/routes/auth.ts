import { Router } from 'express';
import { z } from 'zod';
import { config } from '@/config';
import { requireAuth } from '@/middleware/auth';
import { validate } from '@/middleware/validate';
import { asyncHandler } from '@/utils/asyncHandler';
import { sendSuccess } from '@/utils/apiResponse';
import { UnauthorizedError } from '@/middleware/errorHandler';
import { AuthService } from '@/services/AuthService';
const router = Router();

// Helper: set auth cookies
function setAuthCookies(res: import('express').Response, accessToken: string, refreshToken: string): void {
  const cookieOptions = {
    httpOnly: true,
    secure: config.isProd,
    sameSite: 'strict' as const,
    domain: config.cookieDomain || undefined,
    path: '/',
  };

  res.cookie('access_token', accessToken, {
    ...cookieOptions,
    maxAge: 15 * 60 * 1000, // 15 minutes
  });

  res.cookie('refresh_token', refreshToken, {
    ...cookieOptions,
    maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
  });
}

// Password complexity validation
const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]+$/,
    'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character (@$!%*?&)'
  );

// Zod schemas
const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: passwordSchema,
  fullName: z.string().min(1, 'Full name is required').max(255),
});

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(255).optional(),
  currentPassword: z.string().optional(),
  newPassword: passwordSchema.optional(),
});

// POST /api/auth/register
router.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { email, password, fullName } = req.body as z.infer<typeof registerSchema>;

    const { user, tokens } = await AuthService.register({
      email,
      password,
      full_name: fullName,
    } as any);

    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

    const { password_hash: _, ...userData } = user;
    sendSuccess(res, { user: userData }, 201);
  })
);

// POST /api/auth/login
router.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const { user, tokens } = await AuthService.login(email, password);

    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

    const { password_hash: _, ...userData } = user;
    sendSuccess(res, { user: userData });
  })
);

// POST /api/auth/refresh
router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.['refresh_token'];
    if (!refreshToken) {
      throw new UnauthorizedError('No refresh token provided');
    }

    const accessToken = await AuthService.refresh(refreshToken);

    res.cookie('access_token', accessToken, {
      httpOnly: true,
      secure: config.isProd,
      sameSite: 'strict',
      domain: config.cookieDomain || undefined,
      path: '/',
      maxAge: 15 * 60 * 1000,
    });

    sendSuccess(res, { message: 'Token refreshed' });
  })
);

// POST /api/auth/logout
router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.['refresh_token'];
    if (refreshToken) {
      await AuthService.logout(refreshToken);
    }

    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/' });
    sendSuccess(res, { message: 'Logged out successfully' });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await AuthService.getProfile(req.user!.id);
    const { password_hash: _, ...userData } = user;
    sendSuccess(res, { user: userData });
  })
);

// PATCH /api/auth/me
router.patch(
  '/me',
  requireAuth,
  validate(updateProfileSchema),
  asyncHandler(async (req, res) => {
    const { fullName, currentPassword, newPassword } = req.body as z.infer<
      typeof updateProfileSchema
    >;

    const updatedUser = await AuthService.updateProfile(req.user!.id, {
      fullName,
      currentPassword,
      newPassword,
    });

    if (updatedUser) {
      const { password_hash: _, ...userData } = updatedUser;
      return sendSuccess(res, { user: userData });
    }

    res.status(204).end();
  })
);

// DELETE /api/auth/me
router.delete(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const refreshToken = req.cookies?.['refresh_token'];
    await AuthService.deactivateAccount(req.user!.id, refreshToken);

    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/' });
    
    sendSuccess(res, { message: 'Account deactivated successfully' });
  })
);

export default router;
