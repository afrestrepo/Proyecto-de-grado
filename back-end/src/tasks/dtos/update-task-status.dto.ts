import { IsIn } from 'class-validator';
import { Estado } from '../entities/task.entity';
export class UpdateTaskStatusDto {
  @IsIn([Estado.PENDIENTE, Estado.EN_CURSO, Estado.COMPLETADA])
  estado!: Estado.PENDIENTE | Estado.EN_CURSO | Estado.COMPLETADA;
}
