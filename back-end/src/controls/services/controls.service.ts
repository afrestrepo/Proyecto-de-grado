import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Control } from '../entities/control.entity';
import { UpdateControlDto } from '../dtos/update-control.dto';
import { CreateControlDto } from '../dtos/create-control.dto';
import { Pattern } from '../../patterns/entities/pattern.entity';

@Injectable()
export class ControlsService {
  constructor(
    @InjectRepository(Control)
    private readonly controlRepository: Repository<Control>,
    @InjectRepository(Pattern)
    private readonly patternRepository: Repository<Pattern>,
  ) {}

  async findAll(patternId?: string): Promise<Control[]> {
    if (patternId) {
      return this.controlRepository
        .createQueryBuilder('control')
        .innerJoin('control.patterns', 'pattern', 'pattern.id = :patternId', {
          patternId,
        })
        .getMany();
    }
    return this.controlRepository.find();
  }

  async findOne(id: string): Promise<Control | null> {
    return this.controlRepository.findOne({ where: { id } });
  }

  async findByPattern(patternId: string): Promise<Control[]> {
    return this.controlRepository
      .createQueryBuilder('control')
      .innerJoin('control.patterns', 'pattern', 'pattern.id = :patternId', {
        patternId,
      })
      .getMany();
  }

  async create(input: CreateControlDto): Promise<Control> {
    const existing = await this.findOne(input.id);
    if (existing) throw new Error('Ya existe un control con ese ID.');
    const { patternId, ...fields } = input;
    const patterns: Pattern[] = [];
    if (patternId) {
      const pattern = await this.patternRepository.findOne({ where: { id: patternId } });
      if (!pattern) throw new NotFoundException('Patrón no encontrado.');
      patterns.push(pattern);
    }
    return this.controlRepository.save(this.controlRepository.create({ ...fields, patterns }));
  }

  async update(
    id: string,
    updateControlDto: UpdateControlDto,
  ): Promise<Control | null> {
    const control = await this.controlRepository.findOne({ where: { id }, relations: ['patterns'] });
    if (!control) return null;
    const { patternId, ...fields } = updateControlDto as UpdateControlDto & { patternId?: string };
    Object.assign(control, fields);
    if (patternId !== undefined) {
      const pattern = await this.patternRepository.findOne({ where: { id: patternId } });
      if (!pattern) throw new NotFoundException('Patrón no encontrado.');
      control.patterns = [pattern];
    }
    return this.controlRepository.save(control);
  }

  async remove(id: string): Promise<boolean> {
    const control = await this.findOne(id);
    if (!control) return false;
    const result = await this.controlRepository.delete(id);
    return (result.affected ?? 0) > 0;
  }
}
