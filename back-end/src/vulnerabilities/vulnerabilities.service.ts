import { Injectable, Inject } from '@nestjs/common';
import { Model } from 'mongoose';
import { Vulnerability } from './interfaces/vulnerability.interface';

@Injectable()
export class VulnerabilitiesService {
  constructor(
    @Inject('VULNERABILITY_MODEL') private vulnerabilityModel: Model<Vulnerability>,
  ) {}

  async create(createVulnerabilityDto: any): Promise<Vulnerability> {
    const createdVulnerability = new this.vulnerabilityModel(createVulnerabilityDto);
    return createdVulnerability.save();
  }

  async findAll(): Promise<Vulnerability[]> {
    return this.vulnerabilityModel.find().exec();
  }

  async findPage(options: { page?: number; limit?: number; query?: string }) {
    const page = Math.max(1, options.page ?? 1);
    const limit = Math.min(100, Math.max(1, options.limit ?? 20));
    const query = options.query?.trim();
    const filter: any = {};
    if (query) {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const expression = new RegExp(escaped, 'i');
      filter.$or = [
        { cveId: expression },
        { 'descriptions.value': expression },
        { 'affected.vendor': expression },
        { 'affected.product': expression },
      ];
    }
    const [data, total] = await Promise.all([
      this.vulnerabilityModel.find(filter).sort({ cveId: -1 }).skip((page - 1) * limit).limit(limit).exec(),
      this.vulnerabilityModel.countDocuments(filter).exec(),
    ]);
    return { data, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findWithCvss(limit: number = 200): Promise<Vulnerability[]> {
    return this.vulnerabilityModel
      .find({
        $or: [
          { 'metrics.cvssV4_0.baseScore': { $exists: true, $ne: null } },
          { 'metrics.cvssV3_1.baseScore': { $exists: true, $ne: null } },
        ],
      })
      .limit(limit)
      .exec();
  }

  async findByCVEId(cveId: string): Promise<Vulnerability | null> {
    return this.vulnerabilityModel.findOne({ cveId }).exec();
  }

  async findById(id: string): Promise<Vulnerability | null> {
    return this.vulnerabilityModel.findById(id).exec();
  }

  async update(id: string, updateVulnerabilityDto: any): Promise<Vulnerability | null> {
    return this.vulnerabilityModel
      .findByIdAndUpdate(id, updateVulnerabilityDto, { new: true })
      .exec();
  }

  async delete(id: string): Promise<Vulnerability | null> {
    return this.vulnerabilityModel.findByIdAndDelete(id).exec();
  }

}

