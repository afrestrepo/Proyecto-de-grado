import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController, AccountsController, SecurityController, CompanyController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthGuard } from './auth.guard';
import { RolesGuard } from './roles.guard';
import { AuditService } from './audit.service';
import { Company } from './entities/company.entity';
import { UserAccount } from './entities/user-account.entity';
import { SecurityPolicy } from './entities/security-policy.entity';
import { UserSession } from './entities/user-session.entity';
import { AuditEvent } from './entities/audit-event.entity';
import { AssetAccess } from '../access/entities/asset-access.entity';
import { Tarea, Historial } from '../tasks/entities/task.entity';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([Company, UserAccount, SecurityPolicy, UserSession, AuditEvent, AssetAccess, Tarea, Historial])],
  controllers: [AuthController, AccountsController, SecurityController, CompanyController],
  providers: [
    AuthService, AuditService,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService, AuditService],
})
export class AuthModule {}
