// CompPackage Service - BabataHR
// Business logic for CompPackage entity operations

import { PrismaClient, Prisma } from '@prisma/client';
import {
  CompPackage,
  CreateCompPackageInput,
  UpdateCompPackageInput,
  CompPackageWithPositions,
  calculateAnnualCost,
  validateCompPackage
} from '../models/comp-package.model.js';
import { NotFoundError, ValidationError } from '../lib/errors.js';

export class CompPackageService {
  constructor(private prisma: PrismaClient) {}

  /**
   * Create a new compensation package
   */
  async create(input: CreateCompPackageInput): Promise<CompPackage> {
    const validation = validateCompPackage(input);
    if (!validation.valid) {
      throw new ValidationError('Invalid compensation package', {
        errors: validation.errors
      });
    }

    const annualCost = calculateAnnualCost(
      input.basePay,
      input.bonusRatio,
      input.allowance
    );

    const compPackage = await this.prisma.compPackage.create({
      data: {
        name: input.name,
        basePay: input.basePay,
        bonusRatio: input.bonusRatio,
        allowance: input.allowance,
        gradeBand: input.gradeBand,
        annualCost
      }
    });

    return this.mapToCompPackage(compPackage);
  }

  /**
   * Get compensation package by ID
   */
  async getById(id: string): Promise<CompPackage> {
    const compPackage = await this.prisma.compPackage.findUnique({
      where: { id }
    });

    if (!compPackage) {
      throw new NotFoundError('CompPackage', id);
    }

    return this.mapToCompPackage(compPackage);
  }

  /**
   * Get compensation package by ID with linked positions
   */
  async getByIdWithPositions(id: string): Promise<CompPackageWithPositions> {
    const compPackage = await this.prisma.compPackage.findUnique({
      where: { id },
      include: {
        positions: {
          include: {
            node: {
              select: { id: true, name: true }
            }
          }
        }
      }
    });

    if (!compPackage) {
      throw new NotFoundError('CompPackage', id);
    }

    return {
      ...this.mapToCompPackage(compPackage),
      positions: compPackage.positions.map(p => ({
        id: p.id,
        title: p.title,
        nodeName: p.node.name
      }))
    };
  }

  /**
   * List all compensation packages with pagination
   */
  async list(options?: {
    page?: number;
    limit?: number;
    gradeBand?: string;
  }): Promise<{
    compPackages: CompPackage[];
    total: number;
    page: number;
    limit: number;
  }> {
    const page = options?.page ?? 1;
    const limit = options?.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.CompPackageWhereInput = {};
    if (options?.gradeBand) {
      where.gradeBand = options.gradeBand;
    }

    const [compPackages, total] = await Promise.all([
      this.prisma.compPackage.findMany({
        where,
        skip,
        take: limit,
        orderBy: { gradeBand: 'asc' }
      }),
      this.prisma.compPackage.count({ where })
    ]);

    return {
      compPackages: compPackages.map(cp => this.mapToCompPackage(cp)),
      total,
      page,
      limit
    };
  }

  /**
   * Update a compensation package
   */
  async update(id: string, input: UpdateCompPackageInput): Promise<CompPackage> {
    const compPackage = await this.prisma.compPackage.findUnique({
      where: { id }
    });

    if (!compPackage) {
      throw new NotFoundError('CompPackage', id);
    }

    const basePay = input.basePay ?? compPackage.basePay;
    const bonusRatio = input.bonusRatio ?? compPackage.bonusRatio;
    const allowance = input.allowance ?? compPackage.allowance;

    const validation = validateCompPackage({
      name: input.name ?? compPackage.name,
      basePay: Number(basePay),
      bonusRatio: Number(bonusRatio),
      allowance: Number(allowance),
      gradeBand: input.gradeBand ?? compPackage.gradeBand
    });

    if (!validation.valid) {
      throw new ValidationError('Invalid compensation package', {
        errors: validation.errors
      });
    }

    const annualCost = calculateAnnualCost(Number(basePay), Number(bonusRatio), Number(allowance));

    const updated = await this.prisma.compPackage.update({
      where: { id },
      data: {
        ...(input.name !== undefined && { name: input.name }),
        ...(input.basePay !== undefined && { basePay: input.basePay }),
        ...(input.bonusRatio !== undefined && { bonusRatio: input.bonusRatio }),
        ...(input.allowance !== undefined && { allowance: input.allowance }),
        ...(input.gradeBand !== undefined && { gradeBand: input.gradeBand }),
        annualCost
      }
    });

    return this.mapToCompPackage(updated);
  }

  /**
   * Delete a compensation package (only if not linked to positions)
   */
  async delete(id: string): Promise<void> {
    const compPackage = await this.prisma.compPackage.findUnique({
      where: { id },
      include: { positions: true }
    });

    if (!compPackage) {
      throw new NotFoundError('CompPackage', id);
    }

    if (compPackage.positions.length > 0) {
      throw new ValidationError(
        'Cannot delete compensation package linked to positions',
        {
          compPackageId: id,
          linkedPositions: compPackage.positions.map(p => p.id)
        }
      );
    }

    await this.prisma.compPackage.delete({
      where: { id }
    });
  }

  /**
   * Get available grade bands
   */
  async getGradeBands(): Promise<string[]> {
    const gradeBands = await this.prisma.compPackage.findMany({
      select: { gradeBand: true },
      distinct: ['gradeBand'],
      orderBy: { gradeBand: 'asc' }
    });

    return gradeBands.map(gb => gb.gradeBand);
  }

  private mapToCompPackage(
    record: Prisma.CompPackageGetPayload<Record<string, never>> | Prisma.CompPackageGetPayload<{
      include: { positions: { include: { node: { select: { id: true; name: true } } } } };
    }>
  ): CompPackage {
    return {
      id: record.id,
      name: record.name,
      basePay: Number(record.basePay),
      bonusRatio: Number(record.bonusRatio),
      allowance: Number(record.allowance),
      gradeBand: record.gradeBand,
      annualCost: Number(record.annualCost),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    };
  }
}
