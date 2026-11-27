import { Body, Controller, Get, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { Public, Roles } from './auth.decorators';
import { Role } from './roles';
import type { AuthenticatedRequest } from './auth.types';
import { requestContext } from './auth.types';
import { ChangePasswordDto, ChangeRolesDto, CreateAccountDto, LoginDto, RegisterCompanyDto, UpdateAccountDto, UpdateCompanyDto, UpdatePolicyDto, CreateResponsibleDto } from './auth.dto';
import { UserAccount } from './entities/user-account.entity';

function setSessionCookie(res: Response, token: string, minutes: number) {
  const name = process.env.SESSION_COOKIE_NAME ?? 'risk_session';
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const domain = process.env.SESSION_COOKIE_DOMAIN ? `; Domain=${process.env.SESSION_COOKIE_DOMAIN}` : '';
  res.setHeader('Set-Cookie', `${name}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${minutes * 60}${secure}${domain}`);
}
function clearSessionCookie(res: Response) {
  const name = process.env.SESSION_COOKIE_NAME ?? 'risk_session';
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  const domain = process.env.SESSION_COOKIE_DOMAIN ? `; Domain=${process.env.SESSION_COOKIE_DOMAIN}` : '';
  res.setHeader('Set-Cookie', `${name}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}${domain}`);
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public() @Get('initial-status') initialStatus() { return this.auth.initialStatus(); }

  @Public() @Post('register')
  register(@Body() dto: RegisterCompanyDto, @Req() req: Request) {
    return this.auth.registerInitial(dto, requestContext(req));
  }

  @Public() @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto.username, dto.password, requestContext(req));
    setSessionCookie(res, result.token, result.inactivityMinutes);
    return { user: result.user, expiresAt: result.session.expiresAt };
  }

  @Get('me') me(@Req() req: AuthenticatedRequest) { return this.auth.currentUser(req.user); }

  @Post('logout')
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.user, req.session, requestContext(req));
    clearSessionCookie(res);
    return { loggedOut: true };
  }

  @Post('password/change')
  async changePassword(@Body() dto: ChangePasswordDto, @Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.changePassword(req.user, req.session, dto.currentPassword, dto.newPassword, requestContext(req));
    setSessionCookie(res, req.sessionToken, result.inactivityMinutes);
    return { user: result.user };
  }

  @Get('sessions') sessions(@Req() req: AuthenticatedRequest) { return this.auth.listSessions(req.user); }

  @Post('sessions/:id/close')
  async closeOwnSession(@Param('id') id: string, @Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.closeSession(req.user, id, requestContext(req));
    if (req.session.id === id) clearSessionCookie(res);
    return result;
  }
}

@Controller('accounts')
export class AccountsController {
  constructor(private readonly auth: AuthService) {}

  @Get() @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN)
  list(@Req() req: AuthenticatedRequest, @Query('page') page?: string, @Query('limit') limit?: string, @Query('name') name?: string, @Query('role') role?: Role, @Query('active') active?: string) {
    return this.auth.listAccounts(req.user, { page: page ? Number(page) : 1, limit: limit ? Number(limit) : 20, name, role, active: active === undefined ? undefined : active === 'true' });
  }

  @Post('admins') @Roles(Role.CONFIG_ADMIN)
  createAdmin(@Body() dto: CreateAccountDto, @Req() req: AuthenticatedRequest) {
    return this.auth.createManagedAccount(req.user, dto, requestContext(req));
  }

  @Post('responsibles') @Roles(Role.SECURITY_ADMIN)
  createResponsible(@Body() dto: CreateResponsibleDto, @Req() req: AuthenticatedRequest) {
    return this.auth.createManagedAccount(req.user, { ...dto, role: Role.RESPONSIBLE }, requestContext(req));
  }

  @Patch(':id') @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateAccountDto, @Req() req: AuthenticatedRequest) {
    return this.auth.updateAccount(req.user, id, dto.fullName, requestContext(req));
  }

  @Patch(':id/roles') @Roles(Role.CONFIG_ADMIN)
  changeRoles(@Param('id') id: string, @Body() dto: ChangeRolesDto, @Req() req: AuthenticatedRequest) {
    return this.auth.changeRoles(req.user, id, dto.roles, requestContext(req));
  }

  @Post(':id/deactivate') @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN)
  deactivate(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.auth.deactivateAccount(req.user, id, requestContext(req));
  }

  @Post(':id/reactivate') @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN)
  reactivate(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.auth.reactivateAccount(req.user, id, requestContext(req));
  }

  @Post(':id/reset-password') @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN)
  resetPassword(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.auth.issueTemporaryPassword(req.user, id, requestContext(req));
  }

  @Post(':id/unlock') @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN)
  unlock(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.auth.unlockAccount(req.user, id, requestContext(req));
  }
}

@Controller('security')
export class SecurityController {
  constructor(private readonly auth: AuthService) {}
  @Get('policy') @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN) getPolicy(@Req() req: AuthenticatedRequest) { return this.auth.getSecurityPolicy(req.user); }
  @Patch('policy') @Roles(Role.SECURITY_ADMIN) updatePolicy(@Body() dto: UpdatePolicyDto, @Req() req: AuthenticatedRequest) { return this.auth.updateSecurityPolicy(req.user, dto, requestContext(req)); }
  @Get('audit') @Roles(Role.SECURITY_ADMIN) audit(@Req() req: AuthenticatedRequest, @Query('actorId') actorId?: string, @Query('eventType') eventType?: string, @Query('from') from?: string, @Query('to') to?: string, @Query('page') page?: string, @Query('limit') limit?: string) {
    return this.auth.listAudit(req.user, { actorId, eventType, from, to, page: page ? Number(page) : 1, limit: limit ? Number(limit) : 50 });
  }
  @Get('sessions') @Roles(Role.SECURITY_ADMIN) sessions(@Req() req: AuthenticatedRequest, @Query('userId') userId?: string) { return userId ? this.auth.listSessions(req.user, userId) : this.auth.listAllSessions(req.user); }
  @Post('sessions/:id/close') @Roles(Role.SECURITY_ADMIN) async closeSession(@Param('id') id: string, @Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) { const result = await this.auth.closeSession(req.user, id, requestContext(req), true); if (req.session.id === id) clearSessionCookie(res); return result; }
}

@Controller('company')
export class CompanyController {
  constructor(private readonly auth: AuthService) {}
  @Get() @Roles(Role.CONFIG_ADMIN, Role.SECURITY_ADMIN, Role.RISK_ADMIN, Role.RESPONSIBLE) get(@Req() req: AuthenticatedRequest) { return this.auth.getCompany(req.user); }
  @Patch() @Roles(Role.CONFIG_ADMIN) update(@Body() dto: UpdateCompanyDto, @Req() req: AuthenticatedRequest) { return this.auth.updateCompany(req.user, dto, requestContext(req)); }
}
