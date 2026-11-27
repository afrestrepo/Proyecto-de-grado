import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CreateTaskDto } from '../dtos/create-task.dto';
import { CreateTaskNoteDto } from '../dtos/create-task-note.dto';
import { UpdateTaskDto } from '../dtos/update-task.dto';
import { UploadTaskDocumentDto } from '../dtos/upload-task-document.dto';
import { Tarea, Nota, Documento, Historial, AccionHistorial, Estado } from '../entities/task.entity';
import { Control } from '../../controls/entities/control.entity';
import { MappingResult, MappingStatus } from '../../mapping/entities/mapping-result.entity';
import { Inject } from '@nestjs/common';
import { Model } from 'mongoose';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Tarea)
    private readonly tareaRepo: Repository<Tarea>,
    @InjectRepository(Nota)
    private readonly notaRepo: Repository<Nota>,
    @InjectRepository(Documento)
    private readonly documentoRepo: Repository<Documento>,
    @InjectRepository(Historial)
    private readonly historialRepo: Repository<Historial>,
    @InjectRepository(Control)
    private readonly controlRepo: Repository<Control>,
    @InjectRepository(MappingResult)
    private readonly mappingRepo: Repository<MappingResult>,
    @Inject('RISK_ASSESSMENT_MODEL') private readonly riskAssessmentModel: Model<any>,
    @Inject('THREAT_MODEL') private readonly threatModel: Model<any>,
    @Inject('VULNERABILITY_MODEL') private readonly vulnerabilityModel: Model<any>,
  ) {}

  private async log(entry: {
    tareaId: string;
    accion: AccionHistorial;
    campo?: string;
    valorAntes?: string;
    valorDespues?: string;
    creadoPor: string;
  }): Promise<void> {
    await this.historialRepo.save(this.historialRepo.create(entry));
  }

  private async enrichTarea(tarea: Tarea) {
    const ids = tarea.controles ?? [];
    const [controles, historial, ultimoMapeo, riesgo] = await Promise.all([
      ids.length ? this.controlRepo.findBy({ id: In(ids) }) : Promise.resolve([]),
      this.historialRepo.find({ where: { tareaId: tarea.id }, order: { creadoEn: 'DESC' } }),
      this.mappingRepo.findOne({ where: { taskId: tarea.id, status: MappingStatus.COMPLETED }, order: { createdAt: 'DESC' } }),
      tarea.riesgoId && /^[a-fA-F0-9]{24}$/.test(tarea.riesgoId) ? this.riskAssessmentModel.findById(tarea.riesgoId).lean().exec().catch(() => null) : Promise.resolve(null),
    ]);
    const threatId = tarea.amenazaId ?? (riesgo as any)?.threatId?.toString?.();
    const vulnerabilityId = (riesgo as any)?.vulnerabilityId?.toString?.();
    const [amenaza, vulnerabilidad] = await Promise.all([
      threatId && /^[a-fA-F0-9]{24}$/.test(threatId) ? this.threatModel.findById(threatId).lean().exec().catch(() => null) : Promise.resolve(null),
      vulnerabilityId && /^[a-fA-F0-9]{24}$/.test(vulnerabilityId) ? this.vulnerabilityModel.findById(vulnerabilityId).lean().exec().catch(() => null) : Promise.resolve(null),
    ]);

    let grupo: number | null = null;
    let descripcionGrupo: string | null = null;
    if (ultimoMapeo?.clasificacion) {
      try {
        const parsed = JSON.parse(ultimoMapeo.clasificacion);
        grupo = parsed.grupo ?? null;
        descripcionGrupo = parsed.nombre_grupo ?? null;
      } catch { /* ignorar */ }
    }

    return { ...tarea, controles, historial, grupo, descripcionGrupo, riesgo, amenaza, vulnerabilidad };
  }

  async create(createTaskDto: CreateTaskDto, userId = 'sistema'): Promise<Tarea> {
    const tarea = this.tareaRepo.create({ ...createTaskDto, fechaLimite: createTaskDto.fechaLimite ? new Date(createTaskDto.fechaLimite) : null, responsableId: null, estado: Estado.PENDIENTE, creadoPor: userId });
    const saved = await this.tareaRepo.save(tarea);
    await this.log({ tareaId: saved.id, accion: AccionHistorial.TAREA_CREADA, campo: 'creacion', valorDespues: JSON.stringify({ nombre: saved.nombre, tipo: saved.tipo }), creadoPor: userId });
    return saved;
  }

  async findAll(filters: { estado?: string; tipo?: string; responsableId?: string; sinResponsable?: boolean; activoId?: string; riesgoId?: string } = {}) {
    const qb = this.tareaRepo.createQueryBuilder('tarea').where('tarea.archivada = 0');
    if (filters.estado) qb.andWhere('tarea.estado = :estado', { estado: filters.estado });
    if (filters.tipo) qb.andWhere('LOWER(tarea.tipo) LIKE LOWER(:tipo)', { tipo: `%${filters.tipo}%` });
    if (filters.responsableId) qb.andWhere('tarea.responsableId = :responsableId', { responsableId: filters.responsableId });
    if (filters.sinResponsable) qb.andWhere('tarea.responsableId IS NULL');
    if (filters.activoId) qb.andWhere('tarea.activoId = :activoId', { activoId: filters.activoId });
    if (filters.riesgoId) qb.andWhere('tarea.riesgoId = :riesgoId', { riesgoId: filters.riesgoId });
    const tareas = await qb.orderBy('tarea.nombre', 'ASC').getMany();
    return Promise.all(tareas.map((t) => this.enrichTarea(t)));
  }

  async findWithTreatment() {
    const tareas = await this.tareaRepo
      .createQueryBuilder('tarea')
      .where('tarea.tratamiento IS NOT NULL AND tarea.archivada = 0')
      .orderBy('tarea.nombre', 'ASC')
      .getMany();
    return Promise.all(tareas.map((t) => this.enrichTarea(t)));
  }

  async findWithoutTreatment() {
    const tareas = await this.tareaRepo
      .createQueryBuilder('tarea')
      .where('tarea.tratamiento IS NULL AND tarea.archivada = 0')
      .orderBy('tarea.nombre', 'ASC')
      .getMany();
    return Promise.all(tareas.map((t) => this.enrichTarea(t)));
  }

  async findOne(id: string) {
    const tarea = await this.tareaRepo.findOne({ where: { id, archivada: false } });
    if (!tarea) return null;
    return this.enrichTarea(tarea);
  }

  async update(id: string, updateTaskDto: UpdateTaskDto, userId = 'sistema'): Promise<Tarea | null> {
    const tarea = await this.tareaRepo.findOne({ where: { id, archivada: false } });
    if (!tarea) return null;
    if ([Estado.CERRADA, Estado.CANCELADA].includes(tarea.estado)) throw new Error('Una tarea cerrada o cancelada no se puede editar.');

    for (const [campo, nuevoValor] of Object.entries(updateTaskDto)) {
      if (nuevoValor === undefined) continue;
      const valorAntes = String((tarea as any)[campo] ?? '');
      const valorDespues = String(nuevoValor);
      if (valorAntes === valorDespues) continue;

      let accion = AccionHistorial.TAREA_EDITADA;
      if (campo === 'estado') accion = AccionHistorial.ESTADO_CAMBIADO;
      else if (campo === 'tratamiento') accion = AccionHistorial.TRATAMIENTO_CAMBIADO;

      await this.log({ tareaId: id, accion, campo, valorAntes, valorDespues, creadoPor: userId });
    }

    const patch: any = { ...updateTaskDto };
    if (typeof patch.fechaLimite === 'string') patch.fechaLimite = new Date(patch.fechaLimite);
    Object.assign(tarea, patch);
    return this.tareaRepo.save(tarea);
  }

  async remove(id: string, userId = 'sistema'): Promise<void> {
    const tarea = await this.tareaRepo.findOne({ where: { id, archivada: false } });
    if (!tarea) return;
    tarea.archivada = true;
    await this.tareaRepo.save(tarea);
    await this.log({ tareaId: id, accion: AccionHistorial.TAREA_ARCHIVADA, campo: 'archivada', valorAntes: 'false', valorDespues: 'true', creadoPor: userId });
  }

  async findUnassigned() {
    const tasks = await this.tareaRepo.find({ where: { responsableId: null, archivada: false }, order: { nombre: 'ASC' } });
    return Promise.all(tasks.map((task) => this.enrichTarea(task)));
  }

  async findByResponsible(userId: string, filters: { estado?: string; tipo?: string; activoId?: string; riesgoId?: string } = {}) {
    const qb = this.tareaRepo.createQueryBuilder('tarea').where('tarea.responsableId = :userId AND tarea.archivada = 0', { userId });
    if (filters.estado) qb.andWhere('tarea.estado = :estado', { estado: filters.estado });
    if (filters.tipo) qb.andWhere('LOWER(tarea.tipo) LIKE LOWER(:tipo)', { tipo: `%${filters.tipo}%` });
    if (filters.activoId) qb.andWhere('tarea.activoId = :activoId', { activoId: filters.activoId });
    if (filters.riesgoId) qb.andWhere('tarea.riesgoId = :riesgoId', { riesgoId: filters.riesgoId });
    const tareas = await qb.orderBy('tarea.nombre', 'ASC').getMany();
    return Promise.all(tareas.map((t) => this.enrichTarea(t)));
  }

  async assign(id: string, responsibleId: string | null, userId: string): Promise<Tarea | null> {
    const tarea = await this.tareaRepo.findOne({ where: { id, archivada: false } });
    if (!tarea) return null;
    if ([Estado.CERRADA, Estado.CANCELADA].includes(tarea.estado)) throw new Error('No se puede asignar una tarea cerrada o cancelada.');
    const before = tarea.responsableId ?? '';
    tarea.responsableId = responsibleId;
    await this.tareaRepo.save(tarea);
    await this.log({ tareaId: id, accion: AccionHistorial.RESPONSABLE_ASIGNADO, campo: 'responsableId', valorAntes: before, valorDespues: responsibleId ?? '', creadoPor: userId });
    return tarea;
  }

  async updateState(id: string, estado: Estado, userId: string, motivo?: string): Promise<Tarea | null> {
    const tarea = await this.tareaRepo.findOne({ where: { id, archivada: false } });
    if (!tarea) return null;
    const before = tarea.estado;
    if ([Estado.CERRADA, Estado.CANCELADA].includes(before)) throw new Error('La tarea ya está cerrada o cancelada.');
    if (estado === Estado.CERRADA && before !== Estado.COMPLETADA) throw new Error('Solo se puede cerrar una tarea completada.');
    if (estado === Estado.CANCELADA && !motivo?.trim()) throw new Error('Debes indicar el motivo de cancelación.');
    tarea.estado = estado;
    if (estado === Estado.CANCELADA) tarea.motivoCancelacion = motivo;
    await this.tareaRepo.save(tarea);
    const accion = estado === Estado.CERRADA ? AccionHistorial.TAREA_CERRADA : estado === Estado.CANCELADA ? AccionHistorial.TAREA_CANCELADA : AccionHistorial.ESTADO_CAMBIADO;
    await this.log({ tareaId: id, accion, campo: 'estado', valorAntes: before, valorDespues: estado, creadoPor: userId });
    return tarea;
  }

  async createNote(id: string, dto: CreateTaskNoteDto, userId = 'sistema'): Promise<Nota | null> {
    const tarea = await this.tareaRepo.findOne({ where: { id } });
    if (!tarea) return null;
    const nota = this.notaRepo.create({ texto: dto.texto, tarea, tareaId: tarea.id });
    const saved = await this.notaRepo.save(nota);
    await this.log({ tareaId: id, accion: AccionHistorial.NOTA_AÑADIDA, valorDespues: saved.texto, creadoPor: userId });
    return saved;
  }

  findNotes(id: string): Promise<Nota[]> {
    return this.notaRepo.find({ where: { tareaId: id }, order: { creadoEn: 'DESC' } });
  }

  async updateNote(notaId: string, texto: string, userId = 'sistema'): Promise<Nota | null> {
    const nota = await this.notaRepo.findOne({ where: { id: notaId } });
    if (!nota) return null;
    const valorAntes = nota.texto;
    nota.texto = texto;
    const saved = await this.notaRepo.save(nota);
    await this.log({ tareaId: nota.tareaId, accion: AccionHistorial.NOTA_EDITADA, valorAntes, valorDespues: texto, creadoPor: userId });
    return saved;
  }

  async removeNote(notaId: string, userId = 'sistema'): Promise<void> {
    const nota = await this.notaRepo.findOne({ where: { id: notaId } });
    if (nota) {
      await this.log({ tareaId: nota.tareaId, accion: AccionHistorial.NOTA_ELIMINADA, valorAntes: nota.texto, creadoPor: userId });
    }
    await this.notaRepo.delete(notaId);
  }

  async uploadDocument(id: string, dto: UploadTaskDocumentDto, storageName: string, userId = 'sistema'): Promise<Documento | null> {
    const tarea = await this.tareaRepo.findOne({ where: { id } });
    if (!tarea) return null;
    const doc = this.documentoRepo.create({ nombreArchivo: dto.nombreArchivo, storageName, tarea, tareaId: tarea.id });
    const saved = await this.documentoRepo.save(doc);
    saved.urlArchivo = `/tasks/documents/${saved.id}/download`;
    await this.documentoRepo.save(saved);
    await this.log({ tareaId: id, accion: AccionHistorial.DOCUMENTO_AÑADIDO, valorDespues: saved.nombreArchivo, creadoPor: userId });
    return { id: saved.id, nombreArchivo: saved.nombreArchivo, urlArchivo: saved.urlArchivo, subidoEn: saved.subidoEn, tareaId: saved.tareaId } as Documento;
  }

  findDocumentById(docId: string): Promise<Documento | null> {
    return this.documentoRepo.createQueryBuilder('document')
      .addSelect('document.storageName')
      .where('document.id = :docId', { docId })
      .getOne();
  }

  findDocuments(id: string): Promise<Documento[]> {
    return this.documentoRepo.find({ where: { tareaId: id }, order: { subidoEn: 'DESC' } });
  }

  async updateDocument(docId: string, dto: UploadTaskDocumentDto, userId = 'sistema'): Promise<Documento | null> {
    const doc = await this.documentoRepo.findOne({ where: { id: docId } });
    if (!doc) return null;
    const valorAntes = doc.nombreArchivo;
    Object.assign(doc, dto);
    const saved = await this.documentoRepo.save(doc);
    await this.log({ tareaId: doc.tareaId, accion: AccionHistorial.DOCUMENTO_EDITADO, valorAntes, valorDespues: dto.nombreArchivo, creadoPor: userId });
    return saved;
  }

  async removeDocument(docId: string, userId = 'sistema'): Promise<void> {
    const doc = await this.documentoRepo.findOne({ where: { id: docId } });
    if (doc) {
      await this.log({ tareaId: doc.tareaId, accion: AccionHistorial.DOCUMENTO_ELIMINADO, valorAntes: doc.nombreArchivo, creadoPor: userId });
    }
    await this.documentoRepo.delete(docId);
  }
}
