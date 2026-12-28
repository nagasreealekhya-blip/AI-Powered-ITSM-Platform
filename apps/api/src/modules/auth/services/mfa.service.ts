/**
 * MFA Service — TOTP-based multi-factor authentication (RFC 6238).
 * Generates secrets, verification codes, and QR codes for authenticator apps.
 */
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import * as speakeasy from 'speakeasy';
import * as QRCode from 'qrcode';

@Injectable()
export class MfaService {
  private readonly issuer = 'ITSM Platform';

  /**
   * Generate a new TOTP secret for a user.
   */
  generateSecret(username: string): { secret: string; otpauthUrl: string } {
    const secret = speakeasy.generateSecret({
      length: 32,
      name: `${this.issuer}:${username}`,
      issuer: this.issuer,
    });

    return {
      secret: secret.base32,
      otpauthUrl: secret.otpauth_url ?? '',
    };
  }

  /**
   * Generate a QR code data URL for the TOTP secret.
   */
  async generateQrCode(otpauthUrl: string): Promise<string> {
    return QRCode.toDataURL(otpauthUrl);
  }

  /**
   * Verify a TOTP code against a user's secret.
   * Window of 1 allows for ~30s clock drift.
   */
  verifyToken(token: string, secret: string): boolean {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: 1,
    });
  }

  /**
   * Generate a backup code (8 alphanumeric chars) for MFA recovery.
   */
  generateBackupCode(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }
}
