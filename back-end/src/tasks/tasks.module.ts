import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TasksController } from './controllers/tasks.controller';
import { Tarea, Nota, Documento, Historial } from './entities/task.entity';
import { TasksService } from './services/tasks.service';
import { Control } from '../controls/entities/control.entity';
import { MappingResult } from '../mapping/entities/mapping-result.entity';
import { AccessModule } from '../access/access.module';
import { DatabaseModule } from '../database/database.module';
import { riskAssessmentsProviders } from '../risk-assessments/risk-assessments.providers';
import { threatsProviders } from '../threats/threats.providers';
import { vulnerabilitiesProviders } from '../vulnerabilities/vulnerabilities.providers';

@Module({
  imports: [TypeOrmModule.forFeature([Tarea, Nota, Documento, Historial, Control, MappingResult]), AccessModule, DatabaseModule],
  controllers: [TasksController],
  providers: [TasksService, ...riskAssessmentsProviders, ...threatsProviders, ...vulnerabilitiesProviders],
  exports: [TasksService],
})
export class TasksModule {}
