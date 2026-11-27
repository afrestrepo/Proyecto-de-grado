import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Control } from './entities/control.entity';
import { Pattern } from '../patterns/entities/pattern.entity';
import { ControlsService } from './services/controls.service';
import { ControlsController } from './controllers/controls.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Control, Pattern])],
  controllers: [ControlsController],
  providers: [ControlsService],
})
export class ControlsModule {}
