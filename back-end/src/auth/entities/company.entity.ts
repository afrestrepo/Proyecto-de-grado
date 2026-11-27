import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'companies' })
export class Company {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column({ unique: true }) name!: string;
  @Column({ nullable: true }) nit?: string;
  @Column({ nullable: true }) address?: string;
  @Column({ nullable: true }) phone?: string;
  @Column({ nullable: true }) dataProcessingAcceptedBy!: string;
  @CreateDateColumn() createdAt!: Date;
  @UpdateDateColumn() updatedAt!: Date;
}
