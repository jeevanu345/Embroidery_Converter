import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '@/config';
import * as userRepo from '@/db/repositories/userRepo';
import { redisManager } from '@/services/redis';
import { UnauthorizedError, ConflictError, ValidationError } from '@/middleware/errorHandler';
import type { User, CreateUserInput } from '@/types';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenId: string;
}

export class AuthService {
  private static generateTokens(user: { id: string; email: string; subscription_tier: string }): AuthTokens {
    const tokenId = uuidv4();

    const accessToken = jwt.sign(
      { id: user.id, email: user.email, subscriptionTier: user.subscription_tier, type: 'access' },
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpire } as jwt.SignOptions
    );

    const refreshToken = jwt.sign(
      { id: user.id, tokenId, type: 'refresh' },
      config.jwt.refreshSecret,
      { expiresIn: config.jwt.refreshExpire } as jwt.SignOptions
    );

    return { accessToken, refreshToken, tokenId };
  }

  public static async register(input: CreateUserInput & { password_hash: never, password: string }): Promise<{ user: User; tokens: AuthTokens }> {
    const existing = await userRepo.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await userRepo.create({
      email: input.email,
      password_hash: passwordHash,
      full_name: input.full_name,
    });

    const tokens = this.generateTokens(user);
    const redisClient = redisManager.getCommandClient();
    await redisClient.set(`refresh:${user.id}:${tokens.tokenId}`, 'valid', 'EX', 30 * 24 * 60 * 60);

    return { user, tokens };
  }

  public static async login(email: string, password: string): Promise<{ user: User; tokens: AuthTokens }> {
    const user = await userRepo.findByEmail(email);
    if (!user) throw new UnauthorizedError('Invalid email or password');
    if (!user.is_active) throw new UnauthorizedError('Account is deactivated');

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) throw new UnauthorizedError('Invalid email or password');

    const tokens = this.generateTokens(user);
    const redisClient = redisManager.getCommandClient();
    await redisClient.set(`refresh:${user.id}:${tokens.tokenId}`, 'valid', 'EX', 30 * 24 * 60 * 60);

    return { user, tokens };
  }

  public static async refresh(refreshToken: string): Promise<string> {
    let payload: { id: string; tokenId: string; type: string };
    try {
      payload = jwt.verify(refreshToken, config.jwt.refreshSecret) as typeof payload;
    } catch {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    if (payload.type !== 'refresh') {
      throw new UnauthorizedError('Invalid token type');
    }

    const redisClient = redisManager.getCommandClient();
    const isValid = await redisClient.get(`refresh:${payload.id}:${payload.tokenId}`);
    if (!isValid) throw new UnauthorizedError('Refresh token has been revoked');

    const user = await userRepo.findById(payload.id);
    if (!user) throw new UnauthorizedError('User not found');

    const accessToken = jwt.sign(
      { id: user.id, email: user.email, subscriptionTier: user.subscription_tier, type: 'access' },
      config.jwt.accessSecret,
      { expiresIn: config.jwt.accessExpire } as jwt.SignOptions
    );

    return accessToken;
  }

  public static async logout(refreshToken: string): Promise<void> {
    try {
      const payload = jwt.verify(refreshToken, config.jwt.refreshSecret) as { id: string; tokenId: string };
      const redisClient = redisManager.getCommandClient();
      await redisClient.del(`refresh:${payload.id}:${payload.tokenId}`);
    } catch {
      // Ignore if token already invalid
    }
  }

  public static async getProfile(userId: string): Promise<User> {
    const user = await userRepo.findById(userId);
    if (!user) throw new UnauthorizedError('User not found');
    return user;
  }

  public static async updateProfile(
    userId: string,
    updates: { fullName?: string; currentPassword?: string; newPassword?: string }
  ): Promise<User | null> {
    const user = await userRepo.findById(userId);
    if (!user) throw new UnauthorizedError('User not found');

    const dbUpdates: Record<string, unknown> = {};

    if (updates.fullName) {
      dbUpdates['full_name'] = updates.fullName;
    }

    if (updates.newPassword) {
      if (!updates.currentPassword) {
        throw new ValidationError('Current password is required to change password');
      }
      const validPassword = await bcrypt.compare(updates.currentPassword, user.password_hash);
      if (!validPassword) {
        throw new UnauthorizedError('Current password is incorrect');
      }
      dbUpdates['password_hash'] = await bcrypt.hash(updates.newPassword, 12);
    }

    if (Object.keys(dbUpdates).length > 0) {
      return userRepo.update(user.id, dbUpdates);
    }
    return null; // indicate 204
  }

  public static async deactivateAccount(userId: string, refreshToken?: string): Promise<void> {
    const user = await userRepo.findById(userId);
    if (!user) throw new UnauthorizedError('User not found');

    await userRepo.deactivate(user.id);
    
    if (refreshToken) {
      await this.logout(refreshToken);
    }
  }
}
