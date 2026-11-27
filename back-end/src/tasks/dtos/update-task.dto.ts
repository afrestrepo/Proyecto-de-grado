import { IsArray, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Tratamiento } from '../entities/task.entity';

export class UpdateTaskDto {
  @IsOptional() @IsString() @IsNotEmpty() nombre?: string;
  @IsOptional() @IsString() descripcion?: string;
  @IsOptional() @IsString() tipo?: string;
  @IsOptional() @IsString() amenazaId?: string;
  @IsOptional() @IsString() activoId?: string | null;
  @IsOptional() @IsString() riesgoId?: string | null;
  @IsOptional() @IsDateString() fechaLimite?: string | null;
  @IsOptional() @IsEnum(Tratamiento) tratamiento?: Tratamiento | null;
  @IsOptional() @IsArray() @IsString({ each: true }) controles?: string[];
}
