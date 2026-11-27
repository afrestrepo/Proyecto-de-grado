import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IsNull, Repository } from 'typeorm';
import { Asset } from '../assets/schemas/asset.schema';
import { UserAccount } from '../auth/entities/user-account.entity';
import { AuditService } from '../auth/audit.service';
import { AccessRequest, AccessRequestStatus } from './entities/access-request.entity';
import { AssetAccess } from './entities/asset-access.entity';
import { Role } from '../auth/roles';
import { Tarea, Historial, AccionHistorial, Estado } from '../tasks/entities/task.entity';
import type { AuthenticatedRequest } from '../auth/auth.types';

@Injectable()
export class AccessService {
  constructor(
    @InjectRepository(AssetAccess) private readonly accesses: Repository<AssetAccess>,
    @InjectRepository(AccessRequest) private readonly requests: Repository<AccessRequest>,
    @InjectRepository(UserAccount) private readonly users: Repository<UserAccount>,
    @InjectRepository(Tarea) private readonly tasks: Repository<Tarea>,
    @InjectRepository(Historial) private readonly history: Repository<Historial>,
    @InjectModel(Asset.name) private readonly assetModel: Model<Asset>,
    private readonly audit: AuditService,
  ) {}

  async validateResponsibleUser(userId: string, companyId: string) {
    const user = await this.users.findOne({ where: { id: userId, companyId } });
    if (!user || !user.active || !user.roles.includes(Role.RESPONSIBLE)) throw new BadRequestException('La cuenta debe ser un Usuario responsable activo.');
    return user;
  }

  async hasActiveAccess(userId: string, assetId: string, taskId?: string) {
    const where: any = { userId, assetId, endDate: IsNull() };
    const grants = await this.accesses.find({ where });
    return grants.some((grant) => !taskId || !grant.taskId || grant.taskId === taskId);
  }

  async grant(actor: UserAccount, input: { userId: string; assetId: string; taskId?: string; reason?: string }, context?: { ipAddress?: string; userAgent?: string }) {
    const user = await this.validateResponsibleUser(input.userId, actor.companyId);
    const asset = await this.assetModel.findById(input.assetId).exec();
    if (!asset) throw new NotFoundException('Activo no encontrado.');
    if (input.taskId) {
      const task = await this.tasks.findOne({ where: { id: input.taskId } });
      if (!task || task.archivada || [Estado.CERRADA, Estado.CANCELADA].includes(task.estado)) throw new NotFoundException('La tarea no existe o ya terminó.');
      if (task.activoId && task.activoId !== input.assetId) throw new BadRequestException('El activo no coincide con el activo vinculado a la tarea.');
    }
    const currentQb = this.accesses.createQueryBuilder('access').where('access.userId = :userId AND access.assetId = :assetId AND access.endDate IS NULL', { userId: input.userId, assetId: input.assetId });
    if (input.taskId) currentQb.andWhere('access.taskId = :taskId', { taskId: input.taskId }); else currentQb.andWhere('access.taskId IS NULL');
    const current = await currentQb.getOne();
    if (current) return current;
    const access = await this.accesses.save(this.accesses.create({ userId: input.userId, assetId: input.assetId, taskId: input.taskId, grantedBy: actor.id, reason: input.reason }));
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ASSET_ACCESS_GRANTED', targetType: 'AssetAccess', targetId: access.id, afterValue: { userId: input.userId, assetId: input.assetId, taskId: input.taskId ?? null, reason: input.reason }, context });
    return access;
  }

  async revoke(actor: UserAccount, accessId: string, context?: { ipAddress?: string; userAgent?: string }) {
    const access = await this.accesses.findOne({ where: { id: accessId } });
    if (!access) throw new NotFoundException('Acceso no encontrado.');
    if (!access.endDate) { access.endDate = new Date(); access.revokedBy = actor.id; await this.accesses.save(access); }
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ASSET_ACCESS_REVOKED', targetType: 'AssetAccess', targetId: access.id, beforeValue: { endDate: null }, afterValue: { endDate: access.endDate, userId: access.userId, assetId: access.assetId }, context });
    return { revoked: true };
  }

  async revokeForTask(taskId: string, actorId: string, context?: { ipAddress?: string; userAgent?: string }) {
    const active = await this.accesses.find({ where: { taskId, endDate: IsNull() } });
    for (const access of active) { access.endDate = new Date(); access.revokedBy = actorId; }
    if (active.length) await this.accesses.save(active);
    return active.length;
  }

  async revokeForAsset(assetId: string, actor: UserAccount, context?: { ipAddress?: string; userAgent?: string }) {
    const active = await this.accesses.find({ where: { assetId, endDate: IsNull() } });
    const endedAt = new Date();
    for (const access of active) { access.endDate = endedAt; access.revokedBy = actor.id; }
    if (active.length) await this.accesses.save(active);
    await this.audit.record({
      actorId: actor.id, actorUsername: actor.username,
      eventType: 'ASSET_ACCESS_REVOKED_WITH_ASSET_RETIREMENT', targetType: 'Asset', targetId: assetId,
      beforeValue: { activeAccesses: active.map((access) => ({ id: access.id, userId: access.userId, taskId: access.taskId ?? null })) },
      afterValue: { endedAt, revokedAccesses: active.length }, context,
    });
    return active.length;
  }

  async listAccesses(filters: { userId?: string; assetId?: string }) {
    const where: any = {};
    if (filters.userId) where.userId = filters.userId;
    if (filters.assetId) where.assetId = filters.assetId;
    return this.accesses.find({ where, order: { startDate: 'DESC' } });
  }

  async myAccesses(user: UserAccount) {
    return this.accesses.find({ where: { userId: user.id, endDate: IsNull() }, order: { startDate: 'DESC' } });
  }

  async myAccessibleAssets(user: UserAccount) {
    const grants = await this.myAccesses(user);
    const ids = [...new Set(grants.map((grant) => grant.assetId))];
    if (!ids.length) return [];
    const assets = await this.assetModel.find({ _id: { $in: ids } }).exec();
    return assets.map((asset) => ({ ...asset.toObject(), accessGrants: grants.filter((grant) => grant.assetId === String(asset._id)) }));
  }

  async createRequest(actor: UserAccount, input: { userId: string; assetId: string; taskId: string; reason: string }, context?: { ipAddress?: string; userAgent?: string }) {
    await this.validateResponsibleUser(input.userId, actor.companyId);
    if (!(await this.assetModel.exists({ _id: input.assetId }))) throw new NotFoundException('Activo no encontrado.');
    if (!input.reason?.trim()) throw new BadRequestException('La justificación es obligatoria.');
    const task = await this.tasks.findOne({ where: { id: input.taskId } });
    if (!task || task.archivada || [Estado.CERRADA, Estado.CANCELADA].includes(task.estado)) throw new NotFoundException('La tarea no existe o ya terminó.');
    if (!task.activoId || task.activoId !== input.assetId) throw new BadRequestException('El activo debe coincidir con el activo vinculado a la tarea.');
    if (await this.hasActiveAccess(input.userId, input.assetId, input.taskId)) throw new ConflictException('El usuario ya tiene acceso vigente al activo.');
    const pendingQb = this.requests.createQueryBuilder('request').where('request.userId = :userId AND request.assetId = :assetId AND request.status = :status', { userId: input.userId, assetId: input.assetId, status: AccessRequestStatus.PENDING });
    if (input.taskId) pendingQb.andWhere('request.taskId = :taskId', { taskId: input.taskId }); else pendingQb.andWhere('request.taskId IS NULL');
    const pending = await pendingQb.getOne();
    if (pending) return pending;
    const request = await this.requests.save(this.requests.create({ ...input, previousResponsibleId: task.responsableId ?? null, requesterId: actor.id, status: AccessRequestStatus.PENDING }));
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ASSET_ACCESS_REQUESTED', targetType: 'AccessRequest', targetId: request.id, afterValue: input, context });
    return request;
  }

  async listRequests(actor: UserAccount, status?: AccessRequestStatus) {
    const where: any = {};
    if (status) where.status = status;
    if (actor.roles.includes(Role.RISK_ADMIN) && !actor.roles.includes(Role.SECURITY_ADMIN)) where.requesterId = actor.id;
    return this.requests.find({ where, order: { createdAt: 'DESC' } });
  }

  async decideRequest(actor: UserAccount, id: string, approve: boolean, note?: string, context?: { ipAddress?: string; userAgent?: string }) {
    const request = await this.requests.findOne({ where: { id } });
    if (!request) throw new NotFoundException('Solicitud no encontrada.');
    if (request.status !== AccessRequestStatus.PENDING) throw new ConflictException('La solicitud ya fue atendida.');
    if (approve) {
      // Una solicitud queda ligada al activo y a la tarea que la justificaron.
      // Si la tarea cambió mientras esperaba aprobación, no se concede un acceso obsoleto.
      const task = request.taskId ? await this.tasks.findOne({ where: { id: request.taskId } }) : null;
      const staleTaskRequest = !!request.taskId && (
        !task || task.archivada || [Estado.CERRADA, Estado.CANCELADA].includes(task.estado) ||
        task.activoId !== request.assetId || (task.responsableId ?? null) !== (request.previousResponsibleId ?? null)
      );
      if (staleTaskRequest) {
        request.status = AccessRequestStatus.REJECTED;
        request.decidedBy = actor.id;
        request.decisionNote = note ?? 'Solicitud rechazada automáticamente: la tarea o su activo cambiaron mientras esperaba aprobación.';
        await this.requests.save(request);
        await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'ASSET_ACCESS_REQUEST_STALE_REJECTED', targetType: 'AccessRequest', targetId: id, beforeValue: { status: AccessRequestStatus.PENDING, assetId: request.assetId, taskId: request.taskId }, afterValue: { status: request.status, decisionNote: request.decisionNote }, context });
        return request;
      }
      const access = await this.grant(actor, { userId: request.userId, assetId: request.assetId, taskId: request.taskId ?? undefined, reason: request.reason }, context);
      if (task) {
        const before = task.responsableId ?? '';
        if (before && before !== request.userId) await this.revokeUserTaskAccess(task.id, before, actor.id);
        task.responsableId = request.userId;
        await this.tasks.save(task);
        await this.history.save(this.history.create({ tareaId: task.id, accion: AccionHistorial.RESPONSABLE_ASIGNADO, campo: 'responsableId', valorAntes: before, valorDespues: request.userId, creadoPor: actor.id }));
        await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: 'TASK_RESPONSIBLE_ASSIGNED', targetType: 'Task', targetId: task.id, beforeValue: { responsableId: before || null }, afterValue: { responsableId: request.userId, approvedAccessId: access.id }, context });
      }
      request.status = AccessRequestStatus.APPROVED;
    } else request.status = AccessRequestStatus.REJECTED;
    request.decidedBy = actor.id; request.decisionNote = note ?? null;
    await this.requests.save(request);
    await this.audit.record({ actorId: actor.id, actorUsername: actor.username, eventType: approve ? 'ASSET_ACCESS_REQUEST_APPROVED' : 'ASSET_ACCESS_REQUEST_REJECTED', targetType: 'AccessRequest', targetId: id, beforeValue: { status: AccessRequestStatus.PENDING }, afterValue: { status: request.status, note }, context });
    return request;
  }

  async revokeUserTaskAccess(taskId: string, userId: string, actorId: string) {
    const grants = await this.accesses.find({ where: { taskId, userId, endDate: IsNull() } });
    for (const grant of grants) { grant.endDate = new Date(); grant.revokedBy = actorId; }
    if (grants.length) await this.accesses.save(grants);
    return grants.length;
  }


  async listResponsibleAccounts(companyId: string, assetId?: string, taskId?: string) {
    const users = await this.users.createQueryBuilder('user').where('user.companyId = :companyId AND user.active = 1 AND user.roles LIKE :role', { companyId, role: `%${Role.RESPONSIBLE}%` }).orderBy('user.fullName', 'ASC').getMany();
    return Promise.all(users.map(async (user) => ({
      id: user.id, fullName: user.fullName, username: user.username,
      hasAccess: assetId ? await this.hasActiveAccess(user.id, assetId, taskId) : false,
    })));
  }

  async accessReview() {
    const [accounts, accesses, requests] = await Promise.all([
      this.users.createQueryBuilder('user').where('user.active = 1 AND user.roles LIKE :role', { role: `%${Role.RESPONSIBLE}%` }).orderBy('user.fullName', 'ASC').getMany(),
      this.accesses.find({ order: { startDate: 'DESC' } }),
      this.requests.find({ order: { createdAt: 'DESC' } }),
    ]);
    return { generatedAt: new Date(), responsibleAccounts: accounts.map((user) => ({ id: user.id, fullName: user.fullName, username: user.username })), accesses, requests };
  }

  async assetIdentities() {
    const assets = await this.assetModel.find({}, { _id: 1, id: 1, name: 1, description: 1 }).sort({ name: 1 }).exec();
    return assets.map((asset) => ({ id: String(asset._id), externalId: asset.id, name: asset.name }));
  }

  async accessibleAssetForTask(userId: string, assetId: string, taskId: string) {
    // Una concesión limitada a otra tarea no debe revelar este activo aquí.
    if (!(await this.hasActiveAccess(userId, assetId, taskId))) return null;
    return this.assetModel.findById(assetId).exec();
  }
}
