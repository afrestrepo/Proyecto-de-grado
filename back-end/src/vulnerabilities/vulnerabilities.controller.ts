import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  NotFoundException,
  Query,
  Req,
} from '@nestjs/common';
import { VulnerabilitiesService } from './vulnerabilities.service';
import { Role } from '../auth/roles';
import { Roles } from '../auth/auth.decorators';
import { AuditService } from '../auth/audit.service';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { requestContext } from '../auth/auth.types';

@Controller('vulnerabilities')
export class VulnerabilitiesController {
  constructor(
    private readonly vulnerabilitiesService: VulnerabilitiesService,
    private readonly audit: AuditService,
  ) {}

  @Post()
  @Roles(Role.CONFIG_ADMIN)
  async create(@Body() createVulnerabilityDto: any, @Req() req: AuthenticatedRequest) {
    // Se conserva el contrato original: el servicio recibe el documento CVE completo.
    const created = await this.vulnerabilitiesService.create(createVulnerabilityDto);
    await this.audit.record({
      actorId: req.user.id,
      actorUsername: req.user.username,
      eventType: 'VULNERABILITY_CATALOG_CREATED',
      targetType: 'Vulnerability',
      targetId: String((created as any)._id),
      afterValue: { cveId: (created as any).cveId },
      context: requestContext(req),
    });
    return created;
  }

  @Get()
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  findAll(
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('q') query?: string,
  ) {
    // Sin parámetros mantiene la respuesta original (arreglo completo).
    if (page !== undefined || limit !== undefined || query !== undefined) {
      return this.vulnerabilitiesService.findPage({
        page: page ? Number(page) : 1,
        limit: limit ? Number(limit) : 20,
        query,
      });
    }
    return this.vulnerabilitiesService.findAll();
  }

  @Get('cve/:cveId')
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  async findByCVEId(@Param('cveId') cveId: string) {
    const vulnerability = await this.vulnerabilitiesService.findByCVEId(cveId);
    if (!vulnerability) {
      throw new NotFoundException(`Vulnerability CVE:${cveId} not found`);
    }
    return vulnerability;
  }

  @Get(':id')
  @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
  async findById(@Param('id') id: string) {
    const vulnerability = await this.vulnerabilitiesService.findById(id);
    if (!vulnerability) {
      throw new NotFoundException(`Vulnerability ${id} not found`);
    }
    return vulnerability;
  }

  @Put(':id')
  @Roles(Role.CONFIG_ADMIN)
  async update(
    @Param('id') id: string,
    @Body() updateVulnerabilityDto: any,
    @Req() req: AuthenticatedRequest,
  ) {
    const before = await this.vulnerabilitiesService.findById(id);
    if (!before) throw new NotFoundException(`Vulnerability ${id} not found`);
    // Se conserva el contrato original de actualización parcial mediante Mongoose.
    const updated = await this.vulnerabilitiesService.update(id, updateVulnerabilityDto);
    await this.audit.record({
      actorId: req.user.id,
      actorUsername: req.user.username,
      eventType: 'VULNERABILITY_CATALOG_UPDATED',
      targetType: 'Vulnerability',
      targetId: id,
      beforeValue: { cveId: (before as any).cveId, state: (before as any).state },
      afterValue: { cveId: (updated as any)?.cveId, state: (updated as any)?.state },
      context: requestContext(req),
    });
    return updated;
  }

  @Delete(':id')
  @Roles(Role.CONFIG_ADMIN)
  async delete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const before = await this.vulnerabilitiesService.findById(id);
    if (!before) throw new NotFoundException(`Vulnerability ${id} not found`);
    const deleted = await this.vulnerabilitiesService.delete(id);
    await this.audit.record({
      actorId: req.user.id,
      actorUsername: req.user.username,
      eventType: 'VULNERABILITY_CATALOG_DELETED',
      targetType: 'Vulnerability',
      targetId: id,
      beforeValue: { cveId: (before as any).cveId, state: (before as any).state },
      context: requestContext(req),
    });
    return deleted;
  }
}
