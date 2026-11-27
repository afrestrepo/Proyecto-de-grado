import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { IS_PUBLIC_KEY } from './auth.decorators';
import { UserAccount } from './entities/user-account.entity';
import { UserSession } from './entities/user-session.entity';
import { SecurityPolicy } from './entities/security-policy.entity';
import type { AuthenticatedRequest } from './auth.types';

function readCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(';')) {
    const [key, ...value] = part.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return undefined;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(UserAccount) private readonly users: Repository<UserAccount>,
    @InjectRepository(UserSession) private readonly sessions: Repository<UserSession>,
    @InjectRepository(SecurityPolicy) private readonly policies: Repository<SecurityPolicy>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    const http = context.switchToHttp();
    const req = http.getRequest<AuthenticatedRequest>();
    const res = http.getResponse();

    const method = req.method.toUpperCase();
    if (method === 'OPTIONS') return true;
    // Comprobar el origen también en rutas públicas que crean cuentas o sesiones.
    if (!['GET', 'HEAD'].includes(method)) {
      const origin = req.headers.origin;
      const allowed = (process.env.FRONTEND_ORIGINS ?? 'http://localhost:3000,http://127.0.0.1:3000')
        .split(',').map((item) => item.trim()).filter(Boolean);
      if (!origin || !allowed.includes(origin)) throw new ForbiddenException('Origen de petición no permitido.');
      if (req.headers['sec-fetch-site'] === 'cross-site') throw new ForbiddenException('Petición cross-site bloqueada.');
    }
    if (isPublic) return true;

    const token = readCookie(req.headers.cookie, process.env.SESSION_COOKIE_NAME ?? 'risk_session');
    if (!token) throw new UnauthorizedException('Debes iniciar sesión.');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const session = await this.sessions.findOne({ where: { tokenHash, revokedAt: IsNull() } });
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      if (session) { session.revokedAt = new Date(); session.revokedReason = 'EXPIRADA'; await this.sessions.save(session); }
      throw new UnauthorizedException('La sesión expiró. Inicia sesión nuevamente.');
    }

    const user = await this.users.createQueryBuilder('user')
      .addSelect(['user.passwordHash', 'user.passwordSalt'])
      .where('user.id = :id', { id: session.userId }).getOne();
    if (!user || !user.active) throw new UnauthorizedException('La cuenta está desactivada.');
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) throw new UnauthorizedException('La cuenta está bloqueada temporalmente.');

    const route = req.path;
    if (user.forcePasswordChange && !route.startsWith('/auth/password/change') && !route.startsWith('/auth/logout') && !route.startsWith('/auth/me')) {
      throw new ForbiddenException('Debes cambiar la contraseña temporal antes de continuar.');
    }

    const policy = await this.policies.findOne({ where: { companyId: user.companyId } });
    const inactivityMinutes = policy?.inactivityMinutes ?? 15;
    const now = new Date();
    session.lastActivityAt = now;
    session.expiresAt = new Date(now.getTime() + inactivityMinutes * 60_000);
    await this.sessions.save(session);

    const cookieName = process.env.SESSION_COOKIE_NAME ?? 'risk_session';
    const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
    const domain = process.env.SESSION_COOKIE_DOMAIN ? `; Domain=${process.env.SESSION_COOKIE_DOMAIN}` : '';
    res.setHeader('Set-Cookie', `${cookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${inactivityMinutes * 60}${secure}${domain}`);
    req.user = user;
    req.session = session;
    req.sessionToken = token;
    return true;
  }
}
