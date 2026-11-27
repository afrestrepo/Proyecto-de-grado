import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'security_audit_events' })
@Index(['occurredAt'])
@Index(['actorId'])
@Index(['eventType'])
export class AuditEvent {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ nullable: true }) actorId?: string;
  @Column({ nullable: true }) actorUsername?: string;
  @Column() eventType!: string;
  @Column() targetType!: string;
  @Column({ nullable: true }) targetId?: string;
  @Column({ type: 'text', nullable: true }) beforeValue?: string;
  @Column({ type: 'text', nullable: true }) afterValue?: string;
  @Column({ nullable: true }) ipAddress?: string;
  @Column({ nullable: true }) userAgent?: string;
  @CreateDateColumn() occurredAt!: Date;
}
