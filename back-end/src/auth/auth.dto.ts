import { IsArray, IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Role } from './roles';

export class RegisterCompanyDto {
  @IsString() @IsNotEmpty() @MaxLength(120) companyName!: string;
  @IsString() @IsNotEmpty() @MaxLength(120) fullName!: string;
  @IsString() @MinLength(3) @MaxLength(40) username!: string;
  @IsString() @MinLength(1) @MaxLength(128) password!: string;
  @IsBoolean() acceptedDataProcessing!: boolean;
}
export class LoginDto {
  @IsString() @IsNotEmpty() username!: string;
  @IsString() @IsNotEmpty() password!: string;
}
export class ChangePasswordDto {
  @IsString() @IsNotEmpty() currentPassword!: string;
  @IsString() @MinLength(1) @MaxLength(128) newPassword!: string;
}
export class CreateAccountDto {
  @IsString() @IsNotEmpty() @MaxLength(120) fullName!: string;
  @IsString() @MinLength(3) @MaxLength(40) username!: string;
  @IsEnum(Role) role!: Role;
}
export class CreateResponsibleDto {
  @IsString() @IsNotEmpty() @MaxLength(120) fullName!: string;
  @IsString() @MinLength(3) @MaxLength(40) username!: string;
}
export class UpdateAccountDto {
  @IsString() @IsNotEmpty() @MaxLength(120) fullName!: string;
}
export class ChangeRolesDto {
  @IsArray() @IsEnum(Role, { each: true }) roles!: Role[];
}
export class UpdatePolicyDto {
  @IsOptional() @IsInt() @Min(10) @Max(128) minimumPasswordLength?: number;
  @IsOptional() @IsInt() @Min(3) @Max(10) maximumFailedAttempts?: number;
  @IsOptional() @IsInt() @Min(5) @Max(60) lockDurationMinutes?: number;
  @IsOptional() @IsInt() @Min(5) @Max(60) inactivityMinutes?: number;
  @IsOptional() @IsInt() @Min(1) @Max(72) temporaryPasswordValidityHours?: number;
}
export class UpdateCompanyDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MaxLength(40) nit?: string;
  @IsOptional() @IsString() @MaxLength(200) address?: string;
  @IsOptional() @IsString() @MaxLength(40) phone?: string;
}
