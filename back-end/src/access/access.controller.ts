import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { AccessService } from './access.service';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import { Role } from '../auth/roles';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { requestContext } from '../auth/auth.types';
import { UserAccount } from '../auth/entities/user-account.entity';
import { AccessRequestStatus } from './entities/access-request.entity';

class GrantAccessDto {
  @IsString() @IsNotEmpty() userId!: string;
  @IsString() @IsNotEmpty() assetId!: string;
  @IsOptional() @IsString() taskId?: string;
  @IsOptional() @IsString() @MaxLength(500) reason?: string;
}
class RequestAccessDto {
  @IsString() @IsNotEmpty() userId!: string;
  @IsString() @IsNotEmpty() assetId!: string;
  @IsString() @IsNotEmpty() taskId!: string;
  @IsString() @IsNotEmpty() @MaxLength(1000) reason!: string;
}
class DecisionDto { @IsOptional() @IsString() @MaxLength(1000) note?: string; }

@Controller('accesses')
export class AccessesController {
  constructor(private readonly access: AccessService) {}

  @Get('me') @Roles(Role.RESPONSIBLE)
  mine(@CurrentUser() user: UserAccount) { return this.access.myAccesses(user); }

  @Get('me/assets') @Roles(Role.RESPONSIBLE)
  myAssets(@CurrentUser() user: UserAccount) { return this.access.myAccessibleAssets(user); }

  @Get('assets/identities') @Roles(Role.SECURITY_ADMIN)
  assetIdentities() { return this.access.assetIdentities(); }

  @Get('responsibles') @Roles(Role.RISK_ADMIN)
  responsibles(@CurrentUser() user: UserAccount, @Query('assetId') assetId?: string, @Query('taskId') taskId?: string) { return this.access.listResponsibleAccounts(user.companyId, assetId, taskId); }

  @Get('review-report') @Roles(Role.SECURITY_ADMIN)
  accessReview() { return this.access.accessReview(); }

  @Get() @Roles(Role.SECURITY_ADMIN)
  list(@Query('userId') userId?: string, @Query('assetId') assetId?: string) { return this.access.listAccesses({ userId, assetId }); }

  @Post() @Roles(Role.SECURITY_ADMIN)
  grant(@Body() dto: GrantAccessDto, @CurrentUser() user: UserAccount, @Req() req: AuthenticatedRequest) {
    return this.access.grant(user, dto, requestContext(req));
  }

  @Delete(':id') @Roles(Role.SECURITY_ADMIN)
  revoke(@Param('id') id: string, @CurrentUser() user: UserAccount, @Req() req: AuthenticatedRequest) {
    return this.access.revoke(user, id, requestContext(req));
  }
}

@Controller('access-requests')
export class AccessRequestsController {
  constructor(private readonly access: AccessService) {}

  @Post() @Roles(Role.RISK_ADMIN)
  create(@Body() dto: RequestAccessDto, @CurrentUser() user: UserAccount, @Req() req: AuthenticatedRequest) {
    return this.access.createRequest(user, dto, requestContext(req));
  }

  @Get() @Roles(Role.SECURITY_ADMIN, Role.RISK_ADMIN)
  list(@CurrentUser() user: UserAccount, @Query('status') status?: AccessRequestStatus) {
    return this.access.listRequests(user, status);
  }

  @Patch(':id/approve') @Roles(Role.SECURITY_ADMIN)
  approve(@Param('id') id: string, @Body() dto: DecisionDto, @CurrentUser() user: UserAccount, @Req() req: AuthenticatedRequest) {
    return this.access.decideRequest(user, id, true, dto.note, requestContext(req));
  }

  @Patch(':id/reject') @Roles(Role.SECURITY_ADMIN)
  reject(@Param('id') id: string, @Body() dto: DecisionDto, @CurrentUser() user: UserAccount, @Req() req: AuthenticatedRequest) {
    return this.access.decideRequest(user, id, false, dto.note, requestContext(req));
  }
}
