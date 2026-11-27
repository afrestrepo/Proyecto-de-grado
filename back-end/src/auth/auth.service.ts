import {
  BadRequestException, ConflictException, ForbiddenException, Injectable,
  NotFoundException, UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { Role } from './roles';
import { Company } from './entities/company.entity';
import { UserAccount } from './entities/user-account.entity';
import { SecurityPolicy } from './entities/security-policy.entity';
import { UserSession } from './entities/user-session.entity';
import { AuditEvent } from './entities/audit-event.entity';
import { AuditService } from './audit.service';
import { generateTemporaryPassword, hashPassword, verifyPassword } from './password.util';
import type { RequestContext } from './auth.types';
import { AssetAccess } from '../access/entities/asset-access.entity';
import { Tarea, Estado, Historial, AccionHistorial } from '../tasks/entities/task.entity';

export interface SafeUser {
  id: string; companyId: string; fullName: string; username: string;
  roles: Role[]; active: boolean; forcePasswordChange: boolean;
  temporaryPasswordExpiresAt?: Date | null; lockedUntil?: Date | null; lastLoginAt?: Date | null;
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(Company) private readonly companies: Repository<Company>,
    @InjectRepository(UserAccount) private readonly users: Repository<UserAccount>,
    @InjectRepository(SecurityPolicy) private readonly policies: Repository<SecurityPolicy>,
    @InjectRepository(UserSession) private readonly sessions: Repository<UserSession>,
    @InjectRepository(AuditEvent) private readonly auditEvents: Repository<AuditEvent>,
    @InjectRepository(AssetAccess) private readonly accesses: Repository<AssetAccess>,
    @InjectRepository(Tarea) private readonly tasks: Repository<Tarea>,
    @InjectRepository(Historial) private readonly taskHistory: Repository<Historial>,
    private readonly audit: AuditService,
  ) {}

  toSafeUser(user: UserAccount): SafeUser {
    return {
      id: user.id, companyId: user.companyId, fullName: user.fullName,
      username: user.username, roles: user.roles, active: user.active,
      forcePasswordChange: user.forcePasswordChange,
      temporaryPasswordExpiresAt: user.temporaryPasswordExpiresAt,
      lockedUntil: user.lockedUntil, lastLoginAt: user.lastLoginAt,
    };
  }

  // El registro público admite varias empresas; la unicidad se valida por nombre de empresa y usuario.
  async initialStatus() { return { registrationAvailable: true }; }

  private validateUsername(username: string) {
    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
      throw new BadRequestException('El nombre de usuario debe tener entre 3 y 40 caracteres y solo puede contener letras, números, punto, guion y guion bajo.');
    }
  }

  private async getPolicy(companyId: string): Promise<SecurityPolicy> {
    let policy = await this.policies.findOne({ where: { companyId } });
    if (!policy) policy = await this.policies.save(this.policies.create({ companyId }));
    return policy;
  }

  private async validatePassword(companyId: string, password: string) {
    const policy = await this.getPolicy(companyId);
    if (password.length < policy.minimumPasswordLength) {
      throw new BadRequestException(`La contraseña debe tener al menos ${policy.minimumPasswordLength} caracteres.`);
    }
    if (password.length > 128) throw new BadRequestException('La contraseña no puede superar 128 caracteres.');
  }

  async registerInitial(input: {
    companyName: string; fullName: string; username: string; password: string;
    acceptedDataProcessing: boolean;
  }, context: RequestContext) {
    if (!input.acceptedDataProcessing) throw new BadRequestException('Debes aceptar la política de tratamiento de datos.');

    const companyName = input.companyName.trim();
    const fullName = input.fullName.trim();
    const normalizedUsername = input.username.trim().toLowerCase();
    if (!companyName || !fullName) throw new BadRequestException('La empresa y el nombre completo son obligatorios.');
    this.validateUsername(normalizedUsername);
    if (input.password.length < 12) throw new BadRequestException('La contraseña inicial debe tener al menos 12 caracteres.');
    if (input.password.length > 128) throw new BadRequestException('La contraseña no puede superar 128 caracteres.');

    // Los nombres de empresa se comparan sin distinguir mayúsculas/minúsculas ni espacios exteriores.
    const companyNameKey = companyName.normalize('NFKC').toLocaleLowerCase('es-CO');
    const existingCompanies = await this.companies.find();
    if (existingCompanies.some((company) => company.name.trim().normalize('NFKC').toLocaleLowerCase('es-CO') === companyNameKey)) {
      throw new ConflictException('Ya existe una empresa registrada con ese nombre.');
    }
    const existingUser = await this.users.createQueryBuilder('user')
      .where('LOWER(user.username) = :username', { username: normalizedUsername })
      .getOne();
    if (existingUser) throw new ConflictException('El nombre de usuario ya está registrado.');

    // Se calcula el hash antes de crear registros para evitar empresas incompletas si falla el hash.
    const credentials = await hashPassword(input.password);
    let company: Company;
    try {
      company = await this.companies.save(this.companies.create({ name: companyName, dataProcessingAcceptedBy: fullName }));
    } catch (error) {
      const details = error as { code?: string; driverError?: { code?: string; message?: string } };
      const dbCode = details?.driverError?.code ?? details?.code ?? '';
      const dbMessage = details?.driverError?.message ?? '';
      if (String(dbCode).startsWith('SQLITE_CONSTRAINT') || /unique constraint/i.test(dbMessage)) {
        throw new ConflictException('Ya existe una empresa registrada con ese nombre.');
      }
      throw error;
    }
    const policy = await this.policies.save(this.policies.create({ companyId: company.id }));
    let user: UserAccount;
    try {
      user = await this.users.save(this.users.create({
        companyId: company.id, fullName, username: normalizedUsername,
        roles: [Role.CONFIG_ADMIN, Role.SECURITY_ADMIN, Role.RISK_ADMIN],
        passwordHash: credentials.hash, passwordSalt: credentials.salt,
        active: true, forcePasswordChange: false,
      }));
    } catch (error) {
      await this.policies.delete(policy.id);
      await this.companies.delete(company.id);
      const details = error as { code?: string; driverError?: { code?: string; message?: string } };
      const dbCode = details?.driverError?.code ?? details?.code ?? '';
      const dbMessage = details?.driverError?.message ?? '';
      if (String(dbCode).startsWith('SQLITE_CONSTRAINT') || /unique constraint/i.test(dbMessage)) {
        throw new ConflictException('El nombre de usuario ya está registrado.');
      }
      throw error;
    }
    await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'COMPANY_REGISTERED', targetType: 'Company', targetId: company.id, afterValue: { name: company.name, firstAccount: user.username, roles: user.roles }, context });
    return { company: { id: company.id, name: company.name }, user: this.toSafeUser(user) };
  }

  async login(username: string, password: string, context: RequestContext) {
    const user = await this.users.createQueryBuilder('user').addSelect(['user.passwordHash', 'user.passwordSalt'])
      .where('LOWER(user.username) = LOWER(:username)', { username: username.trim() }).getOne();
    if (!user) {
      await this.audit.record({ eventType: 'LOGIN_FAILED', targetType: 'UserAccount', targetId: username, afterValue: { reason: 'UNKNOWN_USER' }, context });
      throw new UnauthorizedException('Usuario o contraseña incorrectos.');
    }
    const now = new Date();
    if (!user.active) {
      await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'LOGIN_REJECTED_INACTIVE', targetType: 'UserAccount', targetId: user.id, context });
      throw new UnauthorizedException('La cuenta está desactivada.');
    }
    if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
      await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'LOGIN_REJECTED_LOCKED', targetType: 'UserAccount', targetId: user.id, afterValue: { lockedUntil: user.lockedUntil }, context });
      throw new UnauthorizedException('La cuenta está bloqueada temporalmente.');
    }
    if (user.forcePasswordChange && user.temporaryPasswordExpiresAt && user.temporaryPasswordExpiresAt.getTime() <= now.getTime()) {
      await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'TEMP_PASSWORD_EXPIRED', targetType: 'UserAccount', targetId: user.id, context });
      throw new UnauthorizedException('La contraseña temporal venció. Solicita al administrador correspondiente que restablezca tu contraseña.');
    }
    const valid = await verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!valid) {
      const policy = await this.getPolicy(user.companyId);
      const before = user.failedLoginAttempts;
      user.failedLoginAttempts += 1;
      let locked = false;
      if (user.failedLoginAttempts >= policy.maximumFailedAttempts) {
        user.lockedUntil = new Date(now.getTime() + policy.lockDurationMinutes * 60_000);
        user.failedLoginAttempts = 0;
        locked = true;
      }
      await this.users.save(user);
      await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'LOGIN_FAILED', targetType: 'UserAccount', targetId: user.id, beforeValue: { failedAttempts: before }, afterValue: { locked, lockedUntil: user.lockedUntil ?? null }, context });
      if (locked) await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'ACCOUNT_LOCKED', targetType: 'UserAccount', targetId: user.id, afterValue: { durationMinutes: policy.lockDurationMinutes }, context });
      throw new UnauthorizedException(locked ? 'La cuenta fue bloqueada por intentos fallidos.' : 'Usuario o contraseña incorrectos.');
    }

    const before = { failedLoginAttempts: user.failedLoginAttempts, lockedUntil: user.lockedUntil };
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;
    user.lastLoginAt = now;
    await this.users.save(user);
    const policy = await this.getPolicy(user.companyId);
    const token = randomBytes(32).toString('base64url');
    const session = await this.sessions.save(this.sessions.create({
      userId: user.id, tokenHash: createHash('sha256').update(token).digest('hex'),
      device: context.userAgent?.slice(0, 500), ipAddress: context.ipAddress,
      lastActivityAt: now, expiresAt: new Date(now.getTime() + policy.inactivityMinutes * 60_000),
    }));
    await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'LOGIN_SUCCEEDED', targetType: 'UserSession', targetId: session.id, beforeValue: before, afterValue: { expiresAt: session.expiresAt }, context });
    return { token, session, user: this.toSafeUser(user), inactivityMinutes: policy.inactivityMinutes };
  }

  async logout(user: UserAccount, session: UserSession, context: RequestContext) {
    session.revokedAt = new Date(); session.revokedReason = 'LOGOUT';
    await this.sessions.save(session);
    await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'SESSION_CLOSED', targetType: 'UserSession', targetId: session.id, afterValue: { reason: 'LOGOUT' }, context });
  }

  async changePassword(user: UserAccount, session: UserSession, currentPassword: string, newPassword: string, context: RequestContext) {
    const loaded = await this.users.createQueryBuilder('user').addSelect(['user.passwordHash', 'user.passwordSalt']).where('user.id = :id', { id: user.id }).getOne();
    if (!loaded || !(await verifyPassword(currentPassword, loaded.passwordSalt, loaded.passwordHash))) throw new UnauthorizedException('La contraseña actual no es correcta.');
    await this.validatePassword(user.companyId, newPassword);
    const credentials = await hashPassword(newPassword);
    loaded.passwordHash = credentials.hash; loaded.passwordSalt = credentials.salt;
    loaded.forcePasswordChange = false; loaded.temporaryPasswordExpiresAt = null;
    await this.users.save(loaded);
    await this.sessions.createQueryBuilder().update(UserSession)
      .set({ revokedAt: new Date(), revokedReason: 'PASSWORD_CHANGED' })
      .where('userId = :userId AND id != :sessionId AND revokedAt IS NULL', { userId: user.id, sessionId: session.id }).execute();
    const policy = await this.getPolicy(user.companyId);
    session.expiresAt = new Date(Date.now() + policy.inactivityMinutes * 60_000);
    session.lastActivityAt = new Date();
    await this.sessions.save(session);
    await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'PASSWORD_CHANGED', targetType: 'UserAccount', targetId: user.id, context });
    return { user: this.toSafeUser(loaded), inactivityMinutes: policy.inactivityMinutes };
  }

  async listAllSessions(actor: UserAccount) {
    if (!actor.roles.includes(Role.SECURITY_ADMIN)) throw new ForbiddenException();
    const sessions = await this.sessions.createQueryBuilder('session')
      .where('session.revokedAt IS NULL AND session.expiresAt > :now', { now: new Date() })
      .orderBy('session.lastActivityAt', 'DESC')
      .select(['session.id', 'session.userId', 'session.device', 'session.ipAddress', 'session.createdAt', 'session.lastActivityAt', 'session.expiresAt'])
      .getMany();
    const userIds = [...new Set(sessions.map((session) => session.userId))];
    const accounts = userIds.length ? await this.users.find({ where: userIds.map((id) => ({ id })) }) : [];
    const byId = new Map(accounts.map((account) => [account.id, account]));
    return sessions.map((session) => ({
      ...session,
      username: byId.get(session.userId)?.username ?? 'Cuenta no encontrada',
      fullName: byId.get(session.userId)?.fullName ?? '',
    }));
  }

  async listSessions(actor: UserAccount, targetUserId?: string) {
    const userId = targetUserId ?? actor.id;
    if (userId !== actor.id && !actor.roles.includes(Role.SECURITY_ADMIN)) throw new ForbiddenException('Solo el Administrador de seguridad puede consultar sesiones de otras cuentas.');
    return this.sessions.createQueryBuilder('session').where('session.userId = :userId AND session.revokedAt IS NULL AND session.expiresAt > :now', { userId, now: new Date() }).orderBy('session.lastActivityAt', 'DESC').select(['session.id', 'session.userId', 'session.device', 'session.ipAddress', 'session.createdAt', 'session.lastActivityAt', 'session.expiresAt']).getMany();
  }

  async closeSession(actor: UserAccount, sessionId: string, context: RequestContext, allowOther = false) {
    const session = await this.sessions.findOne({ where: { id: sessionId } });
    if (!session) throw new NotFoundException('Sesión no encontrada.');
    if (session.userId !== actor.id && !(allowOther && actor.roles.includes(Role.SECURITY_ADMIN))) throw new ForbiddenException('No puedes cerrar esa sesión.');
    if (!session.revokedAt) {
      session.revokedAt = new Date(); session.revokedReason = 'CLOSED_BY_USER';
      await this.sessions.save(session);
      await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'SESSION_CLOSED', targetType: 'UserSession', targetId: session.id, afterValue: { targetUserId: session.userId }, context });
    }
    return { closed: true };
  }

  async createManagedAccount(actor: UserAccount, input: { fullName: string; username: string; role: Role }, context: RequestContext) {
    const allowed: Role[] = [
      ...(actor.roles.includes(Role.CONFIG_ADMIN) ? [Role.SECURITY_ADMIN, Role.RISK_ADMIN] : []),
      ...(actor.roles.includes(Role.SECURITY_ADMIN) ? [Role.RESPONSIBLE] : []),
    ];
    if (!allowed.includes(input.role)) throw new ForbiddenException('No puedes crear cuentas con ese rol.');
    this.validateUsername(input.username);
    const normalizedUsername = input.username.trim().toLowerCase();
    if (await this.users.findOne({ where: { username: normalizedUsername } })) throw new ConflictException('El nombre de usuario ya está registrado.');
    const policy = await this.getPolicy(actor.companyId);
    const temporaryPassword = generateTemporaryPassword();
    const credentials = await hashPassword(temporaryPassword);
    const user = await this.users.save(this.users.create({
      companyId: actor.companyId, fullName: input.fullName.trim(), username: normalizedUsername,
      roles: [input.role], passwordHash: credentials.hash, passwordSalt: credentials.salt,
      forcePasswordChange: true,
      temporaryPasswordExpiresAt: new Date(Date.now() + policy.temporaryPasswordValidityHours * 3_600_000),
      active: true,
    }));
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ACCOUNT_CREATED', targetType: 'UserAccount', targetId: user.id, afterValue: { username: user.username, fullName: user.fullName, roles: user.roles }, context });
    return { user: this.toSafeUser(user), temporaryPassword };
  }

  async listAccounts(actor: UserAccount, options: { page?: number; limit?: number; name?: string; role?: Role; active?: boolean }) {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 20));
    const qb = this.users.createQueryBuilder('user').where('user.companyId = :companyId', { companyId: actor.companyId });
    if (actor.roles.includes(Role.CONFIG_ADMIN) && !actor.roles.includes(Role.SECURITY_ADMIN)) {
      qb.andWhere("(user.roles LIKE :security OR user.roles LIKE :risk)", { security: `%${Role.SECURITY_ADMIN}%`, risk: `%${Role.RISK_ADMIN}%` });
    }
    if (options.name) qb.andWhere('(LOWER(user.fullName) LIKE LOWER(:name) OR LOWER(user.username) LIKE LOWER(:name))', { name: `%${options.name}%` });
    if (options.role) qb.andWhere('user.roles LIKE :role', { role: `%${options.role}%` });
    if (options.active !== undefined) qb.andWhere('user.active = :active', { active: options.active });
    const [accounts, total] = await qb.orderBy('user.fullName', 'ASC').skip((page - 1) * limit).take(limit).getManyAndCount();
    return { data: accounts.map((account) => this.toSafeUser(account)), page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  private canManage(actor: UserAccount, target: UserAccount) {
    if (target.id === actor.id) throw new ForbiddenException('No puedes administrar tu propia cuenta desde este apartado.');
    if (actor.roles.includes(Role.CONFIG_ADMIN) && (target.roles.includes(Role.SECURITY_ADMIN) || target.roles.includes(Role.RISK_ADMIN)) && !target.roles.includes(Role.CONFIG_ADMIN)) return;
    if (actor.roles.includes(Role.SECURITY_ADMIN) && target.roles.length === 1 && target.roles.includes(Role.RESPONSIBLE)) return;
    throw new ForbiddenException('No puedes administrar esa cuenta.');
  }

  async updateAccount(actor: UserAccount, id: string, fullName: string, context: RequestContext) {
    const target = await this.users.findOne({ where: { id, companyId: actor.companyId } });
    if (!target) throw new NotFoundException('Cuenta no encontrada.');
    this.canManage(actor, target);
    const before = { fullName: target.fullName };
    target.fullName = fullName.trim();
    await this.users.save(target);
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ACCOUNT_UPDATED', targetType: 'UserAccount', targetId: id, beforeValue: before, afterValue: { fullName: target.fullName }, context });
    return this.toSafeUser(target);
  }

  async changeRoles(actor: UserAccount, id: string, roles: Role[], context: RequestContext) {
    if (!actor.roles.includes(Role.CONFIG_ADMIN)) throw new ForbiddenException();
    const target = await this.users.findOne({ where: { id, companyId: actor.companyId } });
    if (!target) throw new NotFoundException('Cuenta no encontrada.');
    if (target.id === actor.id || target.roles.includes(Role.CONFIG_ADMIN)) throw new ForbiddenException('No se puede modificar el rol de esta cuenta.');
    const administrativeRoles = [Role.SECURITY_ADMIN, Role.RISK_ADMIN];
    if (!target.roles.some((role) => administrativeRoles.includes(role))) {
      throw new ForbiddenException('El Administrador de configuración solo puede modificar cuentas administrativas de seguridad o riesgos.');
    }
    const allowed = [Role.SECURITY_ADMIN, Role.RISK_ADMIN];
    if (!roles.length || roles.some((r) => !allowed.includes(r))) throw new BadRequestException('Solo se pueden asignar roles de Administrador de seguridad y Administrador de riesgos.');
    const before = [...target.roles]; target.roles = [...new Set(roles)];
    await this.users.save(target);
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ROLE_CHANGED', targetType: 'UserAccount', targetId: id, beforeValue: before, afterValue: target.roles, context });
    return this.toSafeUser(target);
  }

  async deactivateAccount(actor: UserAccount, id: string, context: RequestContext) {
    const target = await this.users.findOne({ where: { id, companyId: actor.companyId } });
    if (!target) throw new NotFoundException('Cuenta no encontrada.');
    this.canManage(actor, target);
    const before = { active: target.active };
    target.active = false;
    await this.users.save(target);
    await this.sessions.createQueryBuilder().update(UserSession).set({ revokedAt: new Date(), revokedReason: 'ACCOUNT_DEACTIVATED' })
      .where('userId = :id AND revokedAt IS NULL', { id }).execute();
    const activeAccesses = await this.accesses.find({ where: { userId: id, endDate: IsNull() } });
    for (const access of activeAccesses) { access.endDate = new Date(); access.revokedBy = actor.id; }
    if (activeAccesses.length) await this.accesses.save(activeAccesses);
    const openTasks = await this.tasks.createQueryBuilder('task')
      .where('task.responsableId = :id AND task.archivada = 0', { id })
      .andWhere('task.estado NOT IN (:...terminal)', { terminal: [Estado.CERRADA, Estado.CANCELADA] })
      .getMany();
    for (const task of openTasks) {
      const old = task.responsableId;
      task.responsableId = null;
      await this.taskHistory.save(this.taskHistory.create({ tareaId: task.id, accion: AccionHistorial.RESPONSABLE_RETIRADO, campo: 'responsableId', valorAntes: old, valorDespues: '', creadoPor: actor.id }));
    }
    if (openTasks.length) await this.tasks.save(openTasks);
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ACCOUNT_DEACTIVATED', targetType: 'UserAccount', targetId: id, beforeValue: before, afterValue: { active: false, revokedSessions: true, endedAccesses: activeAccesses.length, unassignedTasks: openTasks.length }, context });
    return { deactivated: true, unassignedTasks: openTasks.length, revokedAccesses: activeAccesses.length };
  }

  async issueTemporaryPassword(actor: UserAccount, id: string, context: RequestContext, reason = 'PASSWORD_RESET') {
    const target = await this.users.findOne({ where: { id, companyId: actor.companyId } });
    if (!target) throw new NotFoundException('Cuenta no encontrada.');
    this.canManage(actor, target);
    const policy = await this.getPolicy(actor.companyId);
    const temporaryPassword = generateTemporaryPassword();
    const credentials = await hashPassword(temporaryPassword);
    const before = { forcePasswordChange: target.forcePasswordChange, active: target.active };
    target.passwordHash = credentials.hash; target.passwordSalt = credentials.salt;
    target.forcePasswordChange = true;
    target.temporaryPasswordExpiresAt = new Date(Date.now() + policy.temporaryPasswordValidityHours * 3_600_000);
    target.failedLoginAttempts = 0; target.lockedUntil = null;
    await this.users.save(target);
    await this.sessions.createQueryBuilder().update(UserSession).set({ revokedAt: new Date(), revokedReason: reason })
      .where('userId = :id AND revokedAt IS NULL', { id }).execute();
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: reason === 'ACCOUNT_REACTIVATED' ? 'ACCOUNT_REACTIVATED' : 'PASSWORD_RESET', targetType: 'UserAccount', targetId: id, beforeValue: before, afterValue: { forcePasswordChange: true, temporaryPasswordExpiresAt: target.temporaryPasswordExpiresAt }, context });
    return { user: this.toSafeUser(target), temporaryPassword };
  }

  async reactivateAccount(actor: UserAccount, id: string, context: RequestContext) {
    const target = await this.users.findOne({ where: { id, companyId: actor.companyId } });
    if (!target) throw new NotFoundException('Cuenta no encontrada.');
    this.canManage(actor, target);
    if (target.active) throw new ConflictException('La cuenta ya está activa.');
    target.active = true;
    await this.users.save(target);
    const result = await this.issueTemporaryPassword(actor, id, context, 'REACTIVATION_PASSWORD_RESET');
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ACCOUNT_REACTIVATED', targetType: 'UserAccount', targetId: id, beforeValue: { active: false }, afterValue: { active: true, forcePasswordChange: true }, context });
    return result;
  }

  async unlockAccount(actor: UserAccount, id: string, context: RequestContext) {
    const target = await this.users.findOne({ where: { id, companyId: actor.companyId } });
    if (!target) throw new NotFoundException('Cuenta no encontrada.');
    this.canManage(actor, target);
    const before = { failedLoginAttempts: target.failedLoginAttempts, lockedUntil: target.lockedUntil };
    target.failedLoginAttempts = 0; target.lockedUntil = null;
    await this.users.save(target);
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ACCOUNT_UNLOCKED', targetType: 'UserAccount', targetId: id, beforeValue: before, afterValue: { lockedUntil: null }, context });
    return this.toSafeUser(target);
  }

  async getSecurityPolicy(actor: UserAccount) {
    if (!actor.roles.some((r) => [Role.CONFIG_ADMIN, Role.SECURITY_ADMIN].includes(r))) throw new ForbiddenException();
    return this.getPolicy(actor.companyId);
  }

  async updateSecurityPolicy(actor: UserAccount, input: Partial<SecurityPolicy>, context: RequestContext) {
    if (!actor.roles.includes(Role.SECURITY_ADMIN)) throw new ForbiddenException('Solo el Administrador de seguridad puede modificar la política.');
    const policy = await this.getPolicy(actor.companyId);
    const before = { ...policy };
    const next = { ...policy, ...input };
    if (next.minimumPasswordLength < 10 || next.minimumPasswordLength > 128) throw new BadRequestException('La longitud mínima nunca puede ser inferior a 10 ni superior a 128.');
    if (next.maximumFailedAttempts < 3 || next.maximumFailedAttempts > 10) throw new BadRequestException('Los intentos permitidos deben estar entre 3 y 10.');
    if (next.lockDurationMinutes < 5 || next.lockDurationMinutes > 60) throw new BadRequestException('El bloqueo debe durar entre 5 y 60 minutos.');
    if (next.inactivityMinutes < 5 || next.inactivityMinutes > 60) throw new BadRequestException('La inactividad debe estar entre 5 y 60 minutos.');
    if (next.temporaryPasswordValidityHours < 1 || next.temporaryPasswordValidityHours > 72) throw new BadRequestException('La vigencia de contraseñas temporales debe estar entre 1 y 72 horas.');
    Object.assign(policy, next);
    await this.policies.save(policy);
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'SECURITY_POLICY_CHANGED', targetType: 'SecurityPolicy', targetId: policy.id, beforeValue: before, afterValue: policy, context });
    return policy;
  }

  async listAudit(actor: UserAccount, filters: { actorId?: string; eventType?: string; from?: string; to?: string; page?: number; limit?: number }) {
    if (!actor.roles.includes(Role.SECURITY_ADMIN)) throw new ForbiddenException('Solo el Administrador de seguridad puede consultar la auditoría.');
    const page = Math.max(1, filters.page ?? 1); const limit = Math.min(200, Math.max(1, filters.limit ?? 50));
    const qb = this.auditEvents.createQueryBuilder('event');
    if (filters.actorId) qb.andWhere('event.actorId = :actorId', { actorId: filters.actorId });
    if (filters.eventType) qb.andWhere('event.eventType = :eventType', { eventType: filters.eventType });
    if (filters.from) {
      const from = new Date(filters.from);
      if (Number.isNaN(from.getTime())) throw new BadRequestException('La fecha inicial del filtro no es válida.');
      qb.andWhere('event.occurredAt >= :from', { from });
    }
    if (filters.to) {
      const to = new Date(/^\d{4}-\d{2}-\d{2}$/.test(filters.to) ? `${filters.to}T23:59:59.999` : filters.to);
      if (Number.isNaN(to.getTime())) throw new BadRequestException('La fecha final del filtro no es válida.');
      qb.andWhere('event.occurredAt <= :to', { to });
    }
    const [data, total] = await qb.orderBy('event.occurredAt', 'DESC').skip((page - 1) * limit).take(limit).getManyAndCount();
    return { data, page, limit, total, totalPages: Math.ceil(total / limit) };
  }

  async getCompany(actor: UserAccount) {
    return this.companies.findOne({ where: { id: actor.companyId } });
  }

  async updateCompany(actor: UserAccount, input: Partial<Company>, context: RequestContext) {
    if (!actor.roles.includes(Role.CONFIG_ADMIN)) throw new ForbiddenException('Solo el Administrador de configuración puede editar la empresa.');
    const company = await this.companies.findOne({ where: { id: actor.companyId } });
    if (!company) throw new NotFoundException('Empresa no encontrada.');
    const before = { name: company.name, nit: company.nit, address: company.address, phone: company.phone };
    if (input.name !== undefined) company.name = input.name;
    if (input.nit !== undefined) company.nit = input.nit;
    if (input.address !== undefined) company.address = input.address;
    if (input.phone !== undefined) company.phone = input.phone;
    await this.companies.save(company);
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'COMPANY_UPDATED', targetType: 'Company', targetId: company.id, beforeValue: before, afterValue: { name: company.name, nit: company.nit, address: company.address, phone: company.phone }, context });
    return company;
  }

  async currentUser(user: UserAccount) { return this.toSafeUser(user); }
}
