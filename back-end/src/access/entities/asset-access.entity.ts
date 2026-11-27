import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'asset_accesses' })
@Index(['userId', 'assetId'])
export class AssetAccess {
  @PrimaryGeneratedColumn('uuid') id!: string;
  @Column() userId!: string;
  @Column() assetId!: string;
  @Column({ nullable: true }) taskId?: string | null;
  @Column() grantedBy!: string;
  @Column({ nullable: true }) reason?: string;
  @CreateDateColumn() startDate!: Date;
  @Column({ type: 'datetime', nullable: true }) endDate?: Date | null;
  @Column({ nullable: true }) revokedBy?: string | null;
}
