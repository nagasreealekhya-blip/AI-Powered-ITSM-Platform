/**
 * Auth Controller — authentication and session management endpoints.
 * All endpoints follow RFC 7807 error format via global exception filter.
 */
import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UseGuards,
  Request,
  Get,
  Patch,
  Param,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBody, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshDto } from './dto/refresh.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { VerifyMfaDto } from './dto/verify-mfa.dto';
import { EnableMfaDto } from './dto/enable-mfa.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  // ------------------------------------------------------------------
  // Registration
  // ------------------------------------------------------------------
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new user (requires email verification)' })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ status: 201, description: 'User registered', type: AuthResponseDto })
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  // ------------------------------------------------------------------
  // Login
  // ------------------------------------------------------------------
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(LocalAuthGuard)
  @ApiOperation({ summary: 'Login with email + password' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ status: 200, description: 'Tokens issued or MFA challenge', type: AuthResponseDto })
  login(@Request() req: any, @Body() dto: LoginDto) {
    return this.authService.login(req.user);
  }

  // ------------------------------------------------------------------
  // MFA
  // ------------------------------------------------------------------
  @Post('mfa/setup')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Generate MFA setup secret and QR code' })
  @ApiResponse({ status: 200, description: 'MFA secret + QR code' })
  setupMfa(@CurrentUser() user: any) {
    return this.authService.generateMfaSetup(user.id);
  }

  @Post('mfa/enable')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Enable MFA after verifying TOTP code' })
  @ApiBody({ type: EnableMfaDto })
  @ApiResponse({ status: 200, description: 'MFA enabled' })
  enableMfa(@CurrentUser() user: any, @Body() dto: EnableMfaDto) {
    return this.authService.enableMfa(user.id, dto.totpCode);
  }

  @Post('mfa/disable')
  @UseGuards(JwtAuthGuard)
  @Roles('admin')
  @UseGuards(RolesGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Disable MFA for a user (admin only)' })
  @ApiResponse({ status: 200, description: 'MFA disabled' })
  disableMfa(@Body() body: { userId: string }) {
    return this.authService.disableMfa(body.userId);
  }

  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify TOTP MFA code and get tokens' })
  @ApiBody({ type: VerifyMfaDto })
  @ApiResponse({ status: 200, description: 'Tokens issued after MFA verification' })
  verifyMfa(@Body() dto: VerifyMfaDto) {
    return this.authService.verifyMfa(dto.mfaChallengeId, dto.totpCode);
  }

  // ------------------------------------------------------------------
  // Token Refresh
  // ------------------------------------------------------------------
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using refresh token' })
  @ApiBody({ type: RefreshDto })
  @ApiResponse({ status: 200, description: 'New access + refresh tokens' })
  refresh(@Body() dto: RefreshDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  // ------------------------------------------------------------------
  // Logout
  // ------------------------------------------------------------------
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Logout — revoke all refresh tokens for user' })
  @ApiResponse({ status: 200, description: 'Logged out' })
  logout(@CurrentUser() user: any) {
    return this.authService.logout(user.id);
  }

  // ------------------------------------------------------------------
  // Change Password
  // ------------------------------------------------------------------
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Change password (requires current password)' })
  @ApiBody({ type: ChangePasswordDto })
  @ApiResponse({ status: 200, description: 'Password changed, sessions revoked' })
  changePassword(@CurrentUser() user: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(user.id, dto);
  }

  // ------------------------------------------------------------------
  // Profile
  // ------------------------------------------------------------------
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Get current authenticated user profile with roles/permissions' })
  @ApiResponse({ status: 200, description: 'User profile' })
  me(@CurrentUser() user: any) {
    return this.authService.getProfile(user.id);
  }

  // ------------------------------------------------------------------
  // User Management (admin only)
  // ------------------------------------------------------------------
  @Get('users')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('users:read')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'List all users (admin only)' })
  @ApiResponse({ status: 200, description: 'Paginated user list' })
  listUsers(@CurrentUser() user: User) {
    return this.authService.listUsers(user.tenantId);
  }

  @Post('users')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('users:manage')
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Create a new user (admin only)' })
  @ApiResponse({ status: 201, description: 'User created' })
  createUser(@Body() dto: any, @CurrentUser() user: User) {
    return this.authService.createUser(dto, user.tenantId, user.id);
  }

  @Patch('users/:id')
  @UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
  @Roles('admin')
  @Permissions('users:manage')
  @ApiBearerAuth('access-token')
  @ApiOperation({ summary: 'Update a user (admin only)' })
  @ApiResponse({ status: 200, description: 'User updated' })
  updateUser(
    @Param('id') id: string,
    @Body() dto: any,
    @CurrentUser() user: User,
  ) {
    return this.authService.updateUser(id, dto, user.tenantId);
  }

  // ------------------------------------------------------------------
  // Password Reset
  // ------------------------------------------------------------------
  @Post('password-reset/request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request password reset (sends reset token via email)' })
  @ApiResponse({ status: 200, description: 'Reset requested' })
  requestPasswordReset(@Body() body: { email: string }) {
    return this.authService.requestPasswordReset(body.email);
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Confirm password reset with token' })
  @ApiResponse({ status: 200, description: 'Password reset' })
  confirmPasswordReset(@Body() dto: { token: string; newPassword: string }) {
    return this.authService.confirmPasswordReset(dto.token, dto.newPassword);
  }

  // ------------------------------------------------------------------
  // Email Verification
  // ------------------------------------------------------------------
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verify email with verification token' })
  @ApiResponse({ status: 200, description: 'Email verified' })
  verifyEmail(@Body() body: { token: string }) {
    return this.authService.verifyEmail(body.token);
  }
}
