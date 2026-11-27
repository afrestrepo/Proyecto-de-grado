import { Column, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'security_policies' })
export class SecurityPolicy {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ unique: true }) companyId!: string;
  @Column({ default: 12 }) minimumPasswordLength: number = 12;
  @Column({ default: 5 }) maximumFailedAttempts: number = 5;
  @Column({ default: 15 }) lockDurationMinutes: number = 15;
  @Column({ default: 15 }) inactivityMinutes: number = 15;
  @Column({ default: 24 }) temporaryPasswordValidityHours: number = 24;
  @UpdateDateColumn() updatedAt!: Date;
}
