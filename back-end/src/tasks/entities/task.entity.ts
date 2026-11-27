import {
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Entity,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  JoinColumn,
} from 'typeorm';

export enum Tratamiento {
  Mitigar    = 'mitigar',
  Transferir = 'transferir',
  Evitar     = 'evitar',
  Aceptar    = 'aceptar',
}

export enum Estado {
  PENDIENTE    = 'pendiente',
  EN_CURSO     = 'en curso',
  COMPLETADA   = 'completada',
  CERRADA      = 'cerrada',
  CANCELADA    = 'cancelada',
  // Valores antiguos conservados para no invalidar registros de versiones previas.
  NINGUNO      = 'ninguno',
  TOMADO       = 'tomado',
  EN_PROGRESO  = 'en progreso',
  TERMINADO    = 'terminado',
}

export enum AccionHistorial {
  TAREA_CREADA         = 'TAREA_CREADA',
  TAREA_EDITADA        = 'TAREA_EDITADA',
  TAREA_ARCHIVADA      = 'TAREA_ARCHIVADA',
  ESTADO_CAMBIADO      = 'ESTADO_CAMBIADO',
  TRATAMIENTO_CAMBIADO = 'TRATAMIENTO_CAMBIADO',
  NOTA_AÑADIDA         = 'NOTA_AÑADIDA',
  NOTA_EDITADA         = 'NOTA_EDITADA',
  NOTA_ELIMINADA       = 'NOTA_ELIMINADA',
  DOCUMENTO_AÑADIDO    = 'DOCUMENTO_AÑADIDO',
  DOCUMENTO_EDITADO    = 'DOCUMENTO_EDITADO',
  DOCUMENTO_ELIMINADO  = 'DOCUMENTO_ELIMINADO',
  RESPONSABLE_ASIGNADO = 'RESPONSABLE_ASIGNADO',
  RESPONSABLE_RETIRADO  = 'RESPONSABLE_RETIRADO',
  TAREA_CANCELADA      = 'TAREA_CANCELADA',
  TAREA_CERRADA        = 'TAREA_CERRADA',
}

@Entity({ name: 'tareas' })
export class Tarea {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  nombre!: string;

  @Column({ type: 'simple-enum', enum: Tratamiento, nullable: true })
  tratamiento?: Tratamiento | null;

  @Column({ type: 'simple-enum', enum: Estado, default: Estado.PENDIENTE })
  estado!: Estado;

  @Column({ type: 'text', nullable: true })
  descripcion?: string;

  @Column({ nullable: true })
  tipo?: string;

  @Column({ nullable: true })
  activoId?: string | null;

  @Column({ nullable: true })
  riesgoId?: string | null;

  @Column({ type: 'datetime', nullable: true })
  fechaLimite?: Date | null;

  @Column({ nullable: true })
  creadoPor?: string;

  @Column({ type: 'text', nullable: true })
  motivoCancelacion?: string;

  @Column({ default: false })
  archivada!: boolean;

  @CreateDateColumn()
  creadoEn!: Date;

  @UpdateDateColumn()
  actualizadoEn!: Date;

  @Column({ type: 'simple-array', nullable: true })
  controles?: string[];

  @Column({ nullable: true })
  responsableId?: string | null;

  @Column({ nullable: true })
  amenazaId?: string;

  @OneToMany(() => Nota, (nota) => nota.tarea, { cascade: true, eager: true })
  notas?: Nota[];

  @OneToMany(() => Documento, (doc) => doc.tarea, { cascade: true, eager: true })
  documentos?: Documento[];
}

@Entity({ name: 'notas' })
export class Nota {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  texto!: string;

  @CreateDateColumn()
  creadoEn!: Date;

  @ManyToOne(() => Tarea, (tarea) => tarea.notas, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tareaId' })
  tarea!: Tarea;

  @Column()
  tareaId!: string;
}

@Entity({ name: 'documentos' })
export class Documento {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  nombreArchivo!: string;

  @Column({ nullable: true })
  urlArchivo?: string;

  // Nombre físico aleatorio en disco. Nunca se expone en las respuestas normales.
  @Column({ nullable: true, select: false })
  storageName?: string;

  @CreateDateColumn()
  subidoEn!: Date;

  @ManyToOne(() => Tarea, (tarea) => tarea.documentos, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tareaId' })
  tarea!: Tarea;

  @Column()
  tareaId!: string;
}

@Entity({ name: 'historial' })
export class Historial {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  tareaId!: string;

  @Column({ type: 'simple-enum', enum: AccionHistorial })
  accion!: AccionHistorial;

  @Column({ nullable: true })
  campo?: string;

  @Column({ type: 'text', nullable: true })
  valorAntes?: string;

  @Column({ type: 'text', nullable: true })
  valorDespues?: string;

  @Column()
  creadoPor!: string;

  @CreateDateColumn()
  creadoEn!: Date;
}
