import {
  Body, ConflictException, Controller, Delete, ForbiddenException, Get, NotFoundException,
  Param, Patch, Post, Query, UploadedFile, UseInterceptors, Req, Res,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { basename, extname, join } from 'path';
import { existsSync } from 'fs';
import type { Response } from 'express';
import { randomUUID } from 'crypto';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { CreateTaskDto } from '../dtos/create-task.dto';
import { CreateTaskNoteDto } from '../dtos/create-task-note.dto';
import { UpdateTaskDto } from '../dtos/update-task.dto';
import { UpdateTaskStatusDto } from '../dtos/update-task-status.dto';
import { UploadTaskDocumentDto } from '../dtos/upload-task-document.dto';
import { TasksService } from '../services/tasks.service';
import { AccessService } from '../../access/access.service';
import { CurrentUser, Roles } from '../../auth/auth.decorators';
import { Role } from '../../auth/roles';
import type { AuthenticatedRequest } from '../../auth/auth.types';
import { UserAccount } from '../../auth/entities/user-account.entity';
import { Estado } from '../entities/task.entity';
import { AuditService } from '../../auth/audit.service';
import { requestContext } from '../../auth/auth.types';

const storage = diskStorage({
  destination: join(__dirname, '..', '..', '..', 'uploads'),
  filename: (_req, file, cb) => cb(null, `${randomUUID()}${extname(file.originalname)}`),
});

class AssignTaskDto { @IsString() @IsNotEmpty() userId!: string; @IsOptional() @IsString() @MaxLength(1000) reason?: string; }
class CancelTaskDto { @IsString() @IsNotEmpty() @MaxLength(1000) reason!: string; }

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService, private readonly accessService: AccessService, private readonly audit: AuditService) {}

  private async getVisibleTask(id: string, user: UserAccount) {
    const task: any = await this.tasksService.findOne(id);
    if (!task) throw new NotFoundException('Tarea no encontrada.');
    if (user.roles.includes(Role.RESPONSIBLE)) {
      if (task.responsableId !== user.id) throw new ForbiddenException('La tarea no está asignada a tu cuenta.');
      if (task.activoId) {
        const asset = await this.accessService.accessibleAssetForTask(user.id, task.activoId, task.id);
        if (asset) task.activo = asset;
        else { delete task.activoId; delete task.activo; }
      }
    }
    return task;
  }

  @Post() @Roles(Role.RISK_ADMIN)
  create(@Body() dto: CreateTaskDto, @CurrentUser() user: UserAccount) { return this.tasksService.create(dto, user.id); }

  @Get() @Roles(Role.RISK_ADMIN, Role.RESPONSIBLE)
  async findAll(@CurrentUser() user: UserAccount, @Query('estado') estado?: string, @Query('tipo') tipo?: string, @Query('responsableId') responsableId?: string, @Query('sinResponsable') sinResponsable?: string, @Query('activoId') activoId?: string, @Query('riesgoId') riesgoId?: string) {
    const filters = { estado, tipo, responsableId, sinResponsable: sinResponsable === 'true', activoId, riesgoId };
    const tareas: any[] = user.roles.includes(Role.RISK_ADMIN)
      ? await this.tasksService.findAll(filters)
      : await this.tasksService.findByResponsible(user.id, filters);
    if (!user.roles.includes(Role.RESPONSIBLE)) return tareas;
    return Promise.all(tareas.map(async (task) => {
      if (!task.activoId) return task;
      const asset = await this.accessService.accessibleAssetForTask(user.id, task.activoId, task.id);
      if (asset) return { ...task, activo: asset };
      const { activoId: _hiddenAssetId, activo: _hiddenAsset, ...visibleTask } = task;
      return visibleTask;
    }));
  }

  @Get('unassigned') @Roles(Role.RISK_ADMIN)
  findUnassigned() { return this.tasksService.findUnassigned(); }

  @Get('filter/con-tratamiento') @Roles(Role.RISK_ADMIN)
  findWithTreatment() { return this.tasksService.findWithTreatment(); }

  @Get('filter/sin-tratamiento') @Roles(Role.RISK_ADMIN)
  findWithoutTreatment() { return this.tasksService.findWithoutTreatment(); }

  @Get(':id') @Roles(Role.RISK_ADMIN, Role.RESPONSIBLE)
  findOne(@Param('id') id: string, @CurrentUser() user: UserAccount) { return this.getVisibleTask(id, user); }

  @Get(':id/history') @Roles(Role.RISK_ADMIN, Role.RESPONSIBLE)
  async history(@Param('id') id: string, @CurrentUser() user: UserAccount) {
    const task = await this.getVisibleTask(id, user);
    return task.historial ?? [];
  }

  @Patch(':id') @Roles(Role.RISK_ADMIN)
  async update(@Param('id') id: string, @Body() dto: UpdateTaskDto, @CurrentUser() user: UserAccount) {
    try {
      const before: any = await this.tasksService.findOne(id);
      if (!before) throw new NotFoundException('Tarea no encontrada.');
      if (dto.activoId !== undefined && dto.activoId !== before.activoId && before.responsableId) {
        // Si cambia el activo, se revoca el acceso temporal anterior. El responsable
        // solo se conserva cuando ya tiene acceso vigente al nuevo activo.
        await this.accessService.revokeUserTaskAccess(id, before.responsableId, user.id);
        const nextAssetId = dto.activoId || undefined;
        const canKeepAssignment = !nextAssetId || await this.accessService.hasActiveAccess(before.responsableId, nextAssetId, id);
        if (!canKeepAssignment) await this.tasksService.assign(id, null, user.id);
      }
      const task = await this.tasksService.update(id, dto, user.id);
      if (!task) throw new NotFoundException('Tarea no encontrada.');
      return task;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ConflictException(error instanceof Error ? error.message : 'No fue posible actualizar la tarea.');
    }
  }

  @Patch(':id/assign') @Roles(Role.RISK_ADMIN)
  async assign(@Param('id') id: string, @Body() dto: AssignTaskDto, @CurrentUser() user: UserAccount, @Req() req: AuthenticatedRequest) {
    const task: any = await this.tasksService.findOne(id);
    if (!task) throw new NotFoundException('Tarea no encontrada.');
    await this.accessService.validateResponsibleUser(dto.userId, user.companyId);
    if (task.activoId) {
      const hasAccess = await this.accessService.hasActiveAccess(dto.userId, task.activoId, id);
      if (!hasAccess) {
        const accessRequest = await this.accessService.createRequest(user, {
          userId: dto.userId, assetId: task.activoId, taskId: id,
          reason: dto.reason ?? `Acceso requerido para ejecutar la tarea: ${task.nombre}`,
        }, { ipAddress: req.ip, userAgent: req.get('user-agent') });
        return { assigned: false, accessPending: true, accessRequest };
      }
    }
    const previousResponsible = task.responsableId as string | null;
    const assigned = await this.tasksService.assign(id, dto.userId, user.id);
    if (previousResponsible && previousResponsible !== dto.userId) await this.accessService.revokeUserTaskAccess(id, previousResponsible, user.id);
    await this.audit.record({ actorId: user.id, actorUsername: user.username, eventType: 'TASK_RESPONSIBLE_ASSIGNED', targetType: 'Task', targetId: id, beforeValue: { responsableId: previousResponsible }, afterValue: { responsableId: dto.userId, taskStatus: assigned?.estado }, context: requestContext(req) });
    return { assigned: true, task: assigned };
  }

  @Patch(':id/status') @Roles(Role.RESPONSIBLE)
  async updateStatus(@Param('id') id: string, @Body() dto: UpdateTaskStatusDto, @CurrentUser() user: UserAccount) {
    const task: any = await this.tasksService.findOne(id);
    if (!task) throw new NotFoundException('Tarea no encontrada.');
    if (task.responsableId !== user.id) throw new ForbiddenException('Solo puedes actualizar tus propias tareas.');
    try {
      const updated = await this.tasksService.updateState(id, dto.estado, user.id);
      return updated;
    } catch (error) {
      throw new ConflictException(error instanceof Error ? error.message : 'No fue posible cambiar el estado.');
    }
  }

  @Post(':id/close') @Roles(Role.RISK_ADMIN)
  async close(@Param('id') id: string, @CurrentUser() user: UserAccount) {
    try {
      const task = await this.tasksService.updateState(id, Estado.CERRADA, user.id);
      if (!task) throw new NotFoundException('Tarea no encontrada.');
      const revokedAccesses = await this.accessService.revokeForTask(id, user.id);
      return { task, revokedAccesses };
    } catch (error) { throw new ConflictException(error instanceof Error ? error.message : 'No fue posible cerrar la tarea.'); }
  }

  @Post(':id/cancel') @Roles(Role.RISK_ADMIN)
  async cancel(@Param('id') id: string, @Body() dto: CancelTaskDto, @CurrentUser() user: UserAccount) {
    try {
      const task = await this.tasksService.updateState(id, Estado.CANCELADA, user.id, dto.reason);
      if (!task) throw new NotFoundException('Tarea no encontrada.');
      const revokedAccesses = await this.accessService.revokeForTask(id, user.id);
      return { task, revokedAccesses };
    } catch (error) { throw new ConflictException(error instanceof Error ? error.message : 'No fue posible cancelar la tarea.'); }
  }

  @Delete(':id') @Roles(Role.RISK_ADMIN)
  async remove(@Param('id') id: string, @CurrentUser() user: UserAccount) {
    await this.tasksService.remove(id, user.id);
    await this.accessService.revokeForTask(id, user.id);
    return { archived: true };
  }

  @Post(':id/notes') @Roles(Role.RISK_ADMIN)
  createNote(@Param('id') id: string, @Body() dto: CreateTaskNoteDto, @CurrentUser() user: UserAccount) { return this.tasksService.createNote(id, dto, user.id); }

  @Get(':id/notes') @Roles(Role.RISK_ADMIN, Role.RESPONSIBLE)
  async findNotes(@Param('id') id: string, @CurrentUser() user: UserAccount) { await this.getVisibleTask(id, user); return this.tasksService.findNotes(id); }

  @Patch('notes/:notaId') @Roles(Role.RISK_ADMIN)
  updateNote(@Param('notaId') notaId: string, @Body('texto') texto: string, @CurrentUser() user: UserAccount) { return this.tasksService.updateNote(notaId, texto, user.id); }

  @Delete('notes/:notaId') @Roles(Role.RISK_ADMIN)
  removeNote(@Param('notaId') notaId: string, @CurrentUser() user: UserAccount) { return this.tasksService.removeNote(notaId, user.id); }

  @Post(':id/documents') @Roles(Role.RISK_ADMIN)
  @UseInterceptors(FileInterceptor('file', { storage, limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadDocument(@Param('id') id: string, @UploadedFile() file: Express.Multer.File, @CurrentUser() user: UserAccount) {
    if (!file) throw new ConflictException('Debes adjuntar un archivo.');
    return this.tasksService.uploadDocument(id, { nombreArchivo: file.originalname }, file.filename, user.id);
  }

  @Get(':id/documents') @Roles(Role.RISK_ADMIN, Role.RESPONSIBLE)
  async findDocuments(@Param('id') id: string, @CurrentUser() user: UserAccount) { await this.getVisibleTask(id, user); return this.tasksService.findDocuments(id); }

  @Get('documents/:docId/download') @Roles(Role.RISK_ADMIN, Role.RESPONSIBLE)
  async downloadDocument(@Param('docId') docId: string, @CurrentUser() user: UserAccount, @Res() res: Response) {
    const document = await this.tasksService.findDocumentById(docId);
    if (!document) throw new NotFoundException('Documento no encontrado.');
    // La misma autorización de detalle garantiza que un responsable solo descargue
    // documentos de sus tareas asignadas y que conserve acceso al activo vinculado.
    await this.getVisibleTask(document.tareaId, user);
    const fileName = basename(document.storageName ?? document.urlArchivo ?? '');
    if (!fileName || fileName === '.' || fileName === '..') throw new NotFoundException('Archivo no disponible.');
    const filePath = join(join(__dirname, '..', '..', '..', 'uploads'), fileName);
    if (!existsSync(filePath)) throw new NotFoundException('El archivo ya no está disponible.');
    return res.download(filePath, document.nombreArchivo, (error) => {
      if (error && !res.headersSent) res.status(404).end();
    });
  }

  @Patch('documents/:docId') @Roles(Role.RISK_ADMIN)
  updateDocument(@Param('docId') docId: string, @Body() dto: UploadTaskDocumentDto, @CurrentUser() user: UserAccount) { return this.tasksService.updateDocument(docId, dto, user.id); }

  @Delete('documents/:docId') @Roles(Role.RISK_ADMIN)
  removeDocument(@Param('docId') docId: string, @CurrentUser() user: UserAccount) { return this.tasksService.removeDocument(docId, user.id); }
}
