import { IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class CreateControlDto {
  @IsString() @IsNotEmpty() @MaxLength(100) id!: string;
  @IsString() @IsNotEmpty() @MaxLength(200) name!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() family?: string;
  @IsOptional() @IsString() familyName?: string;
  @IsOptional() @IsString() descriptionEs?: string;
  @IsOptional() @IsString() supplementalGuidance?: string;
  @IsOptional() @IsString() enhancements?: string;
  @IsOptional() @IsString() patternId?: string;
  @IsOptional() @IsBoolean() baselineLow?: boolean;
  @IsOptional() @IsBoolean() baselineModerate?: boolean;
  @IsOptional() @IsBoolean() baselineHigh?: boolean;
}
