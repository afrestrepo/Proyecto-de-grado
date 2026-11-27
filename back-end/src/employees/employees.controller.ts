import { Body, Controller, Delete, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { Repository } from 'typeorm';
import { Employee } from './employee.entity';
import type { AuthenticatedRequest } from '../auth/auth.types';
import { requestContext } from '../auth/auth.types';
import { Roles } from '../auth/auth.decorators';
import { Role } from '../auth/roles';
import { AuditService } from '../auth/audit.service';

class EmployeeDto {
  @IsString() @IsNotEmpty() @MaxLength(120) fullName!: string;
  @IsOptional() @IsString() @MaxLength(40) employeeCode?: string;
  @IsOptional() @IsString() @MaxLength(120) position?: string;
  @IsOptional() @IsString() @MaxLength(120) department?: string;
  @IsOptional() @IsString() @MaxLength(120) contact?: string;
}

class UpdateEmployeeDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(120) fullName?: string;
  @IsOptional() @IsString() @MaxLength(40) employeeCode?: string;
  @IsOptional() @IsString() @MaxLength(120) position?: string;
  @IsOptional() @IsString() @MaxLength(120) department?: string;
  @IsOptional() @IsString() @MaxLength(120) contact?: string;
}

@Controller('employees')
@Roles(Role.CONFIG_ADMIN)
export class EmployeesController {
  constructor(@InjectRepository(Employee) private readonly employees: Repository<Employee>, private readonly audit: AuditService) {}
  @Get() @Roles(Role.CONFIG_ADMIN, Role.RISK_ADMIN) list(@Req() req: AuthenticatedRequest) { return this.employees.find({ where: { companyId: req.user.companyId }, order: { fullName: 'ASC' } }); }
  @Post() async create(@Body() dto: EmployeeDto, @Req() req: AuthenticatedRequest) {
    const saved = await this.employees.save(this.employees.create({ ...dto, companyId: req.user.companyId }));
    await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'EMPLOYEE_CREATED', targetType: 'Employee', targetId: saved.id, afterValue: dto, context: requestContext(req) });
    return saved;
  }
  @Patch(':id') async update(@Param('id') id: string, @Body() dto: UpdateEmployeeDto, @Req() req: AuthenticatedRequest) {
    const employee = await this.employees.findOne({ where: { id, companyId: req.user.companyId } });
    if (!employee) return null;
    const before = { ...employee }; Object.assign(employee, dto);
    await this.employees.save(employee);
    await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'EMPLOYEE_UPDATED', targetType: 'Employee', targetId: id, beforeValue: before, afterValue: dto, context: requestContext(req) });
    return employee;
  }
  @Delete(':id') async remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const employee = await this.employees.findOne({ where: { id, companyId: req.user.companyId } });
    if (!employee) return { removed: false };
    employee.active = false;
    await this.employees.save(employee);
    await this.audit.record({ actorId: req.user.id, actorUsername: req.user.username, eventType: 'EMPLOYEE_DEACTIVATED', targetType: 'Employee', targetId: id, beforeValue: { active: true }, afterValue: { active: false }, context: requestContext(req) });
    return { removed: true };
  }
}
