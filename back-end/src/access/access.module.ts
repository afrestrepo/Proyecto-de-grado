import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MongooseModule } from '@nestjs/mongoose';
import { AccessService } from './access.service';
import { AccessesController, AccessRequestsController } from './access.controller';
import { AssetAccess } from './entities/asset-access.entity';
import { AccessRequest } from './entities/access-request.entity';
import { UserAccount } from '../auth/entities/user-account.entity';
import { Tarea, Historial } from '../tasks/entities/task.entity';
import { Asset, AssetSchema } from '../assets/schemas/asset.schema';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    AuthModule,
    TypeOrmModule.forFeature([AssetAccess, AccessRequest, UserAccount, Tarea, Historial]),
    MongooseModule.forFeature([{ name: Asset.name, schema: AssetSchema }]),
  ],
  controllers: [AccessesController, AccessRequestsController],
  providers: [AccessService],
  exports: [AccessService],
})
export class AccessModule {}
