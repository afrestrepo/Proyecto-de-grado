import { Role } from '../../auth/roles';
import { Roles } from '../../auth/auth.decorators';
import {
  Controller,
  Get,
  Post,
  Patch,
  ConflictException,
  Req,
  Param,
  Delete,
  Body,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Query,
} from '@nestjs/common';
import { ControlsService } from '../services/controls.service';
import { UpdateControlDto } from '../dtos/update-control.dto';
import { CreateControlDto } from '../dtos/create-control.dto';
import type { AuthenticatedRequest } from '../../auth/auth.types';
import { requestContext } from '../../auth/auth.types';
import { AuditService } from '../../auth/audit.service';
import { Control } from '../entities/control.entity';

@Controller('controls')
export class ControlsController {
  constructor(private readonly controlsService: ControlsService, private readonly audit: AuditService) {}

  @Post()
  @Roles(Role.CONFIG_ADMIN)
  async create(@Body() dto: CreateControlDto, @Req() req: AuthenticatedRequest) {
    try {
      const control = await this.controlsService.create(dto);
      await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'CONTROL_CREATED', targetType: 'Control', targetId: control.id, afterValue: dto, context: requestContext(req) });
      return control;
    } catch (error) { throw new ConflictException(error instanceof Error ? error.message : 'No fue posible crear el control.'); }
  }

  @Get()
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  async findAll(@Query('patternId') patternId?: string): Promise<Control[]> {
    return this.controlsService.findAll(patternId);
  }

  @Get('pattern/:patternId')
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  async findByPattern(
    @Param('patternId') patternId: string,
  ): Promise<Control[]> {
    return this.controlsService.findByPattern(patternId);
  }

  @Get(':id')
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  async findOne(@Param('id') id: string): Promise<Control> {
    const control = await this.controlsService.findOne(id);
    if (!control) {
      throw new NotFoundException(`Control con ID ${id} no encontrado`);
    }
    return control;
  }

  @Patch(':id')
  @Roles(Role.CONFIG_ADMIN)
  async update(
    @Param('id') id: string,
    @Body() updateControlDto: UpdateControlDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<Control> {
    const before = await this.controlsService.findOne(id);
    const control = await this.controlsService.update(id, updateControlDto);
    if (!control) {
      throw new NotFoundException(`Control con ID ${id} no encontrado`);
    }
    await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'CONTROL_UPDATED', targetType: 'Control', targetId: id, beforeValue: before, afterValue: updateControlDto, context: requestContext(req) });
    return control;
  }

  @Delete(':id')
  @Roles(Role.CONFIG_ADMIN)
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id') id: string, @Req() req: AuthenticatedRequest): Promise<void> {
    const before = await this.controlsService.findOne(id);
    const removed = await this.controlsService.remove(id);
    if (!removed) {
      throw new NotFoundException(`Control con ID ${id} no encontrado`);
    }
    await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'CONTROL_DELETED', targetType: 'Control', targetId: id, beforeValue: before, context: requestContext(req) });
  }
}
