import { IsArray, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Tratamiento } from '../entities/task.entity';

export class CreateTaskDto {
  @IsString() @IsNotEmpty() nombre!: string;
  @IsOptional() @IsString() descripcion?: string;
  @IsOptional() @IsString() tipo?: string;
  @IsOptional() @IsString() amenazaId?: string;
  @IsOptional() @IsString() activoId?: string;
  @IsOptional() @IsString() riesgoId?: string;
  @IsOptional() @IsDateString() fechaLimite?: string;
  @IsOptional() @IsEnum(Tratamiento) tratamiento?: Tratamiento | null;
  @IsOptional() @IsArray() @IsString({ each: true }) controles?: string[];
}
