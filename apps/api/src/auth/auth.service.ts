import { Injectable, UnauthorizedException, Logger } from '@nestjs/common';
import { SQLiteService } from '../database/sqlite.service';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const ACCESS_TOKEN_TTL = '15m';
const REFRESH_TOKEN_TTL = '30d';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private readonly sqlite: SQLiteService) {}

  /** Hash a password using bcrypt. */
  private async hashPassword(password: string): Promise<string> {
    const saltRounds = 10;
    return bcrypt.hash(password, saltRounds);
  }

  /** Verify a password against a hash. */
  private async verifyPassword(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /** Find a user by email. */
  private async findByEmail(email: string): Promise<any> {
    const sql = 'SELECT * FROM users WHERE email = ?';
    return this.sqlite.get(sql, [email]);
  }

  /** Register a new user. */
  async register(email: string, password: string, role: string = 'USER'): Promise<TokenPair> {
    const existing = await this.findByEmail(email);
    if (existing) {
      throw new UnauthorizedException('Email already registered');
    }

    const passwordHash = await this.hashPassword(password);
    const userId = Math.random().toString(36).substr(2, 9);
    const now = new Date().toISOString();

    // Insert user
    const userSql = `
      INSERT INTO users (id, email, passwordHash, role, status, createdAt, updatedAt)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    this.sqlite.run(userSql, [userId, email, passwordHash, role, 'ACTIVE', now, now]);

    // Create token pair
    return this.generateTokenPair(userId, email, role);
  }

  /** Login and return token pair. */
  async login(email: string, password: string): Promise<TokenPair> {
    const user = await this.findByEmail(email);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const passwordMatch = await this.verifyPassword(password, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.generateTokenPair(user.id, user.email, user.role);
  }

  /** Generate an access token and a refresh token. */
  private generateTokenPair(userId: string, email: string, role: string): TokenPair {
    const accessPayload = { sub: userId, email, role };
    const accessToken = jwt.sign(accessPayload, process.env.JWT_SECRET || 'your-secret-key', {
      expiresIn: ACCESS_TOKEN_TTL,
    });

    const refreshPayload = { sub: userId, email, role };
    const refreshToken = jwt.sign(refreshPayload, process.env.JWT_SECRET || 'your-secret-key', {
      expiresIn: REFRESH_TOKEN_TTL,
    });

    // Persist refresh token hash in DB
    const refreshHash = bcrypt.hashSync(refreshToken, 10);
    const now = new Date().toISOString();
    this.sqlite.run(
      `INSERT INTO refresh_tokens (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
      [refreshHash, userId, now, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()],
    );

    return { accessToken, refreshToken };
  }

  /** Refresh access token using a valid refresh token. */
  async refreshAccessToken(refreshToken: string): Promise<TokenPair> {
    // Verify the token (without verifying signature expiry? we'll verify)
    let payload: any;
    try {
      payload = jwt.verify(refreshToken, process.env.JWT_SECRET || 'your-secret-key');
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Look up the stored hash
    const sql = 'SELECT * FROM refresh_tokens WHERE user_id = ?';
    const row = this.sqlite.get(sql, [payload.sub]);
    if (!row) {
      throw new UnauthorizedException('Refresh token not found or expired');
    }

    // Compare hash
    const isValid = await bcrypt.compare(refreshToken, row.token_hash);
    if (!isValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    // Check expiry (stored in expires_at)
    const expiresAt = new Date(row.expires_at);
    if (new Date() > expiresAt) {
      // Remove stale token
      this.sqlite.run('DELETE FROM refresh_tokens WHERE user_id = ?', [payload.sub]);
      throw new UnauthorizedException('Refresh token expired');
    }

    // Issue new token pair
    return this.generateTokenPair(payload.sub, payload.email, payload.role);
  }

  /** Revoke a refresh token (e.g., on logout). */
  async revokeRefreshToken(refreshToken: string): Promise<boolean> {
    let payload: any;
    try {
      payload = jwt.verify(refreshToken, process.env.JWT_SECRET || 'your-secret-key');
    } catch {
      return false;
    }
    const result = this.sqlite.run(
      'DELETE FROM refresh_tokens WHERE user_id = ?',
      [payload.sub],
    );
    return result.changes > 0;
  }
}