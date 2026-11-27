import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { Role } from '../roles';

@Entity({ name: 'user_accounts' })
@Index(['username'], { unique: true })
export class UserAccount {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column() companyId!: string;
  @Column({ length: 120 }) fullName!: string;
  @Column({ length: 40 }) username!: string;
  @Column({ type: 'simple-array' }) roles!: Role[];
  @Column({ select: false }) passwordHash!: string;
  @Column({ select: false }) passwordSalt!: string;
  @Column({ default: false }) forcePasswordChange!: boolean;
  @Column({ type: 'datetime', nullable: true }) temporaryPasswordExpiresAt?: Date | null;
  @Column({ default: true }) active!: boolean;
  @Column({ default: 0 }) failedLoginAttempts!: number;
  @Column({ type: 'datetime', nullable: true }) lockedUntil?: Date | null;
  @Column({ type: 'datetime', nullable: true }) lastLoginAt?: Date | null;
  @CreateDateColumn() createdAt!: Date;
  @UpdateDateColumn() updatedAt!: Date;
}
