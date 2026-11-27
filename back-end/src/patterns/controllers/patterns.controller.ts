import { Role } from '../../auth/roles';
import { Roles } from '../../auth/auth.decorators';
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Req,
  ConflictException,
  Param,
  Delete,
  HttpCode,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { PatternsService } from '../services/patterns.service';
import { Pattern } from '../entities/pattern.entity';
import { CreatePatternDto } from '../dtos/create-pattern.dto';
import { UpdatePatternDto } from '../dtos/update-pattern.dto';
import type { AuthenticatedRequest } from '../../auth/auth.types';
import { requestContext } from '../../auth/auth.types';
import { AuditService } from '../../auth/audit.service';

@Controller('patterns')
export class PatternsController {
  constructor(private readonly patternsService: PatternsService, private readonly audit: AuditService) {}

  @Post()
  @Roles(Role.CONFIG_ADMIN)
  async create(@Body() dto: CreatePatternDto, @Req() req: AuthenticatedRequest) {
    try {
      const pattern = await this.patternsService.create(dto);
      await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'PATTERN_CREATED', targetType: 'Pattern', targetId: pattern.id, afterValue: dto, context: requestContext(req) });
      return pattern;
    } catch (error) { throw new ConflictException(error instanceof Error ? error.message : 'No fue posible crear el patrón.'); }
  }

  @Get()
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  async findAll(): Promise<Pattern[]> {
    return this.patternsService.findAll();
  }

  @Get(':id')
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  async findOne(@Param('id') id: string): Promise<Pattern> {
    const pattern = await this.patternsService.findOne(id);
    if (!pattern) {
      throw new NotFoundException(`Patrón con ID ${id} no encontrado`);
    }
    return pattern;
  }

  @Patch(':id')
  @Roles(Role.CONFIG_ADMIN)
  async update(@Param('id') id: string, @Body() dto: UpdatePatternDto, @Req() req: AuthenticatedRequest) {
    const before = await this.patternsService.findOne(id);
    if (!before) throw new NotFoundException(`Patrón con ID ${id} no encontrado`);
    const updated = await this.patternsService.update(id, dto);
    await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'PATTERN_UPDATED', targetType: 'Pattern', targetId: id, beforeValue: before, afterValue: dto, context: requestContext(req) });
    return updated;
  }

  @Delete(':id')
  @Roles(Role.CONFIG_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @Req() req: AuthenticatedRequest): Promise<void> {
    const before = await this.patternsService.findOne(id);
    const removed = await this.patternsService.remove(id);
    if (!removed) {
      throw new NotFoundException(`Patrón con ID ${id} no encontrado`);
    }
    await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'PATTERN_DELETED', targetType: 'Pattern', targetId: id, beforeValue: before, context: requestContext(req) });
  }
}
