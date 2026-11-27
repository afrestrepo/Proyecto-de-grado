import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/** Trabajadores de la empresa: actores del inventario, nunca cuentas de acceso a la plataforma. */
@Entity({ name: 'employees' })
export class Employee {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column() companyId!: string;
  @Column({ length: 120 }) fullName!: string;
  @Column({ nullable: true }) employeeCode?: string;
  @Column({ nullable: true }) position?: string;
  @Column({ nullable: true }) department?: string;
  @Column({ nullable: true }) contact?: string;
  @Column({ default: true }) active!: boolean;
  @CreateDateColumn() createdAt!: Date;
  @UpdateDateColumn() updatedAt!: Date;
}
