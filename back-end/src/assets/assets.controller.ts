import { Role } from '../auth/roles';
import { Roles } from '../auth/auth.decorators';
import { Controller, Get, Post, Put, Delete, Param, Body, HttpException, HttpStatus, Req } from '@nestjs/common';
import { AssetsService } from './assets.service';
import { AssetDocument } from './schemas/asset.schema';
import { CreateAssetDto } from './dto/create-asset.dto';
import { UpdateAssetDto } from './dto/update-asset.dto';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { requestContext } from '../auth/auth.types';
import { AuditService } from '../auth/audit.service';
import { AccessService } from '../access/access.service';

@Controller('assets')
export class AssetsController {
  constructor(private readonly assetsService: AssetsService, private readonly audit: AuditService, private readonly access: AccessService) {}

    /** El administrador de configuración gestiona el inventario, no el contenido de riesgos. */
    private hideRiskInformation<T>(asset: T): T {
        if (!asset) return asset;
        const value: any = typeof (asset as any).toObject === 'function' ? (asset as any).toObject() : { ...(asset as any) };
        delete value.vulnerableThreats;
        delete value.vulnerabilities;
        delete value.commonVulnerabilities;
        return value;
    }

    private canViewRiskInformation(req: AuthenticatedRequest): boolean {
        return req.user.roles.includes(Role.RISK_ADMIN);
    }

    @Post()
    @Roles(Role.CONFIG_ADMIN)
    async create(@Body() createAssetDto: CreateAssetDto, @Req() req: AuthenticatedRequest) {
        const asset = await this.assetsService.create(createAssetDto);
        await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'ASSET_CREATED', targetType: 'Asset', targetId: String(asset._id), afterValue: { id: asset.id, name: asset.name }, context: requestContext(req) });
        return asset;
    }

    @Get()
    @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
    async findAll(@Req() req: AuthenticatedRequest) {
        const assets = await this.assetsService.findAll();
        return this.canViewRiskInformation(req) ? assets : assets.map((asset) => this.hideRiskInformation(asset));
    }

    @Get(':id')
    @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
    async findById(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
        const asset = await this.assetsService.findById(id);
        return this.canViewRiskInformation(req) ? asset : this.hideRiskInformation(asset);
    }

    @Get('/id/:id')
    @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN)
    async findBySecId(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
        const asset = await this.assetsService.findBySecId(id);
        if (!asset) {
            return { message: "Asset no encontrado", data: null };
        }
        return this.canViewRiskInformation(req) ? asset : this.hideRiskInformation(asset);
    }

    @Put(':id')
    @Roles(Role.CONFIG_ADMIN)
    async update(@Param('id') id: string, @Body() updateAssetDto: UpdateAssetDto, @Req() req: AuthenticatedRequest) {
        const before = await this.assetsService.findById(id);
        if (!before) throw new HttpException('Activo no encontrado.', HttpStatus.NOT_FOUND);
        const updated = await this.assetsService.update(id, updateAssetDto);
        await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'ASSET_UPDATED', targetType: 'Asset', targetId: id, beforeValue: { id: before.id, name: before.name }, afterValue: { id: updated?.id, name: updated?.name }, context: requestContext(req) });
        return this.canViewRiskInformation(req) ? updated : this.hideRiskInformation(updated);
    }

    @Delete(':id')
    @Roles(Role.CONFIG_ADMIN)
    async delete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
        const before = await this.assetsService.findById(id);
        if (!before) throw new HttpException('Activo no encontrado.', HttpStatus.NOT_FOUND);
        const revokedAccesses = await this.access.revokeForAsset(id, req.user, requestContext(req));
        const deleted = await this.assetsService.delete(id);
        await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'ASSET_DELETED', targetType: 'Asset', targetId: id, beforeValue: { id: before.id, name: before.name }, afterValue: { deleted: !!deleted, revokedAccesses }, context: requestContext(req) });
        return deleted;
    }

    @Post(':id/identify-threats')
    @Roles(Role.RISK_ADMIN)
    async identifyThreats(@Param('id') id: string): Promise<AssetDocument> {
        try {
        const asset = await this.assetsService.identifyVulnerableThreats(id);
        if (!asset) {
            throw new HttpException(
            `Asset with ID ${id} not found or could not be updated.`,
            HttpStatus.NOT_FOUND,
            );
        }
        return asset;
        } catch (error) {
            if (error instanceof Error) {
                throw new HttpException(
                    `Error identifying threats for asset ${id}: ${error.message}`,
                    HttpStatus.INTERNAL_SERVER_ERROR,
                );
            }
            throw new HttpException(
                `Unexpected error identifying threats for asset ${id}.`,
                HttpStatus.INTERNAL_SERVER_ERROR,
            );
        }
    }

    /**
     * Endpoint para obtener las amenazas vulnerables de un activo (empresa).
     * @param id - ID del activo (empresa).
     * @returns {Promise<AssetDocument>} Activo con sus amenazas vulnerables.
     * @throws {HttpException} Si el activo no existe.
     */
    @Get(':id/threats')
    @Roles(Role.RISK_ADMIN)
    async getVulnerableThreats(@Param('id') id: string): Promise<AssetDocument> {
        const asset = await this.assetsService.findById(id);
        if (!asset) {
        throw new HttpException(
            `Asset with ID ${id} not found.`,
            HttpStatus.NOT_FOUND,
        );
        }
        return asset;
    }

    @Post(':id/identify-specific-vulnerabilities')
    @Roles(Role.RISK_ADMIN)
    async identifySpecificVulnerabilities(@Param('id') id: string) {
        return this.assetsService.identifySpecificVulnerabilities(id);
    }

    @Post(':id/identify-common-vulnerabilities')
    @Roles(Role.RISK_ADMIN)
    async identifyCommonVulnerabilities(@Param('id') id: string) {
        return this.assetsService.identifyCommonVulnerabilities(id);
    }

    @Post(':id/identify-vulnerabilities')
    @Roles(Role.RISK_ADMIN)
    async identifyAllVulnerabilities(@Param('id') id: string): Promise<AssetDocument> {
        await this.identifySpecificVulnerabilities(id);
        return this.identifyCommonVulnerabilities(id);
    }
}
