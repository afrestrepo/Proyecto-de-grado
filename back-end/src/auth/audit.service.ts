import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { AuditEvent } from './entities/audit-event.entity';

export interface AuditContext { ipAddress?: string; userAgent?: string; actorUsername?: string; }

@Injectable()
export class AuditService {
  constructor(@InjectRepository(AuditEvent) private readonly repo: Repository<AuditEvent>) {}

  async record(input: {
    actorId?: string; actorUsername?: string; eventType: string; targetType: string;
    targetId?: string; beforeValue?: unknown; afterValue?: unknown; context?: AuditContext;
  }): Promise<void> {
    const serialize = (value: unknown) => value === undefined ? undefined : JSON.stringify(value);
    await this.repo.save(this.repo.create({
      actorId: input.actorId,
      actorUsername: input.actorUsername ?? input.context?.actorUsername,
      eventType: input.eventType,
      targetType: input.targetType,
      targetId: input.targetId,
      beforeValue: serialize(input.beforeValue),
      afterValue: serialize(input.afterValue),
      ipAddress: input.context?.ipAddress,
      userAgent: input.context?.userAgent,
    }));
  }
}
