import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Pattern } from '../entities/pattern.entity';
import { CreatePatternDto } from '../dtos/create-pattern.dto';
import { UpdatePatternDto } from '../dtos/update-pattern.dto';

@Injectable()
export class PatternsService {
  constructor(
    @InjectRepository(Pattern)
    private readonly patternRepository: Repository<Pattern>,
  ) {}

  async findAll(): Promise<Pattern[]> {
    return this.patternRepository.find({ relations: ['controls'] });
  }

  async findOne(id: string): Promise<Pattern | null> {
    return this.patternRepository.findOne({
      where: { id },
      relations: ['controls'],
    });
  }

  async create(input: CreatePatternDto): Promise<Pattern> {
    const existing = await this.patternRepository.findOne({ where: [{ id: input.id }, { slug: input.slug }] });
    if (existing) throw new Error('Ya existe un patrón con ese ID o slug.');
    return this.patternRepository.save(this.patternRepository.create({ ...input, status: input.status ?? 'active' }));
  }

  async update(id: string, input: UpdatePatternDto): Promise<Pattern | null> {
    const pattern = await this.patternRepository.findOne({ where: { id } });
    if (!pattern) return null;
    Object.assign(pattern, input);
    return this.patternRepository.save(pattern);
  }

  async remove(id: string): Promise<boolean> {
    const pattern = await this.patternRepository.findOne({ where: { id } });
    if (!pattern) return false;
    const result = await this.patternRepository.delete(id);
    return (result.affected ?? 0) > 0;
  }
}
