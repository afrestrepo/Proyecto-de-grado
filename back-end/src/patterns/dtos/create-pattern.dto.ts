import { IsArray, IsOptional, IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class CreatePatternDto {
  @IsString() @IsNotEmpty() @MaxLength(100) id!: string;
  @IsString() @IsNotEmpty() @MaxLength(160) slug!: string;
  @IsString() @IsNotEmpty() @MaxLength(200) title!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() classification?: string;
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsArray() @IsString({ each: true }) authors?: string[];
  @IsOptional() @IsString() datePublished?: string;
  @IsOptional() @IsString() dateModified?: string;
  @IsOptional() @IsString() keyControlAreas?: string;
  @IsOptional() @IsString() assumptions?: string;
  @IsOptional() @IsString() typicalChallenges?: string;
  @IsOptional() @IsString() threatResistance?: string;
  @IsOptional() @IsString() indications?: string;
  @IsOptional() @IsString() contraIndications?: string;
  @IsOptional() @IsString() developmentAreas?: string;
}
