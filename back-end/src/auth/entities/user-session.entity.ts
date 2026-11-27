import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'user_sessions' })
@Index(['tokenHash'], { unique: true })
export class UserSession {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column() userId!: string;
  @Column({ length: 64 }) tokenHash!: string;
  @Column({ nullable: true }) device?: string;
  @Column({ nullable: true }) ipAddress?: string;
  @Column({ type: 'datetime' }) expiresAt!: Date;
  @Column({ type: 'datetime', nullable: true }) revokedAt?: Date | null;
  @Column({ nullable: true }) revokedReason?: string;
  @CreateDateColumn() createdAt!: Date;
  @Column({ type: 'datetime' }) lastActivityAt!: Date;
}
