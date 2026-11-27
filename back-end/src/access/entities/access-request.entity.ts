import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

export enum AccessRequestStatus { PENDING = 'PENDIENTE', APPROVED = 'APROBADA', REJECTED = 'RECHAZADA' }

@Entity({ name: 'asset_access_requests' })
@Index(['status', 'createdAt'])
export class AccessRequest {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column() requesterId!: string;
  @Column() userId!: string;
  @Column() assetId!: string;
  @Column({ nullable: true }) taskId?: string | null;
  @Column({ nullable: true }) previousResponsibleId?: string | null;
  @Column({ type: 'text' }) reason!: string;
  @Column({ type: 'simple-enum', enum: AccessRequestStatus, default: AccessRequestStatus.PENDING }) status!: AccessRequestStatus;
  @Column({ nullable: true }) decidedBy?: string | null;
  @Column({ type: 'text', nullable: true }) decisionNote?: string | null;
  @CreateDateColumn() createdAt!: Date;
  @UpdateDateColumn() updatedAt!: Date;
}
