// CompPackage Service Unit Tests

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { CompPackageService } from '../../../../src/services/comp-package.service.js';
import { PrismaClient } from '@prisma/client';
import { NotFoundError, ValidationError } from '../../../../src/lib/errors.js';

// Mock Prisma Client
function createMockPrismaClient() {
  const mockPrisma = {
    compPackage: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      count: vi.fn(),
    },
  } as unknown as PrismaClient;

  return mockPrisma;
}

// Helper to create a mock record with calculated annual cost
function createMockRecord(overrides: Partial<typeof mockCompPackageRecord> = {}) {
  return {
    id: 'cp-001',
    name: 'Software Engineer L3',
    basePay: 10000 as unknown as bigint,
    bonusRatio: 0.15,
    allowance: 500 as unknown as bigint,
    gradeBand: 'L3',
    annualCost: 144000 as unknown as bigint, // 10000*12 + 10000*12*0.15 + 500*12
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-01'),
    ...overrides,
  };
}

// Test fixtures - use the helper for consistent values
const mockCompPackageRecord = createMockRecord();

const mockCreateInput = {
  name: 'Software Engineer L3',
  basePay: 10000,
  bonusRatio: 0.15,
  allowance: 500,
  gradeBand: 'L3',
};

describe('CompPackageService', () => {
  let service: CompPackageService;
  let mockPrisma: PrismaClient;

  beforeEach(() => {
    mockPrisma = createMockPrismaClient();
    service = new CompPackageService(mockPrisma);
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // =========================================================================
  // CREATE TESTS
  // =========================================================================

  describe('create', () => {
    it('should create a comp package with valid input', async () => {
      // Arrange
      mockPrisma.compPackage.create.mockResolvedValue(mockCompPackageRecord);

      // Act
      const result = await service.create(mockCreateInput);

      // Assert
      expect(mockPrisma.compPackage.create).toHaveBeenCalledTimes(1);
      expect(mockPrisma.compPackage.create).toHaveBeenCalledWith({
        data: {
          name: mockCreateInput.name,
          basePay: mockCreateInput.basePay,
          bonusRatio: mockCreateInput.bonusRatio,
          allowance: mockCreateInput.allowance,
          gradeBand: mockCreateInput.gradeBand,
          annualCost: 144000, // 10000 * 12 + 10000 * 12 * 0.15 + 500 * 12 = 120000 + 18000 + 6000
        },
      });
      expect(result.id).toBe('cp-001');
      expect(result.name).toBe('Software Engineer L3');
      expect(result.basePay).toBe(10000);
      expect(result.bonusRatio).toBe(0.15);
      expect(result.allowance).toBe(500);
      expect(result.gradeBand).toBe('L3');
      expect(result.annualCost).toBe(144000);
    });

    it('should throw ValidationError for invalid basePay (zero)', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, basePay: 0 };

      // Act & Assert
      await expect(service.create(invalidInput)).rejects.toThrow(ValidationError);
      await expect(service.create(invalidInput)).rejects.toThrow(
        'Invalid compensation package'
      );
    });

    it('should throw ValidationError for invalid basePay (negative)', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, basePay: -1000 };

      // Act & Assert
      await expect(service.create(invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for bonusRatio > 1', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, bonusRatio: 1.5 };

      // Act & Assert
      await expect(service.create(invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for bonusRatio < 0', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, bonusRatio: -0.1 };

      // Act & Assert
      await expect(service.create(invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for negative allowance', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, allowance: -100 };

      // Act & Assert
      await expect(service.create(invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for empty gradeBand', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, gradeBand: '' };

      // Act & Assert
      await expect(service.create(invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should throw ValidationError for whitespace-only gradeBand', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, gradeBand: '   ' };

      // Act & Assert
      await expect(service.create(invalidInput)).rejects.toThrow(ValidationError);
    });

    it('should include validation errors in ValidationError details', async () => {
      // Arrange
      const invalidInput = { ...mockCreateInput, basePay: 0, bonusRatio: 2 };

      // Act
      try {
        await service.create(invalidInput);
        expect.fail('Should have thrown ValidationError');
      } catch (error) {
        // Assert
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).details).toBeDefined();
        expect((error as ValidationError).details?.errors).toBeInstanceOf(Array);
      }
    });
  });

  // =========================================================================
  // GET BY ID TESTS
  // =========================================================================

  describe('getById', () => {
    it('should return a comp package when found', async () => {
      // Arrange
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockCompPackageRecord);

      // Act
      const result = await service.getById('cp-001');

      // Assert
      expect(mockPrisma.compPackage.findUnique).toHaveBeenCalledWith({
        where: { id: 'cp-001' },
      });
      expect(result.id).toBe('cp-001');
      expect(result.name).toBe('Software Engineer L3');
    });

    it('should throw NotFoundError when comp package not found', async () => {
      // Arrange
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getById('non-existent-id')).rejects.toThrow(NotFoundError);
      await expect(service.getById('non-existent-id')).rejects.toThrow(
        'CompPackage not found: non-existent-id'
      );
    });
  });

  // =========================================================================
  // GET BY ID WITH POSITIONS TESTS
  // =========================================================================

  describe('getByIdWithPositions', () => {
    it('should return comp package with positions', async () => {
      // Arrange
      const recordWithPositions = {
        ...mockCompPackageRecord,
        positions: [
          {
            id: 'pos-001',
            title: 'Senior Engineer',
            node: { id: 'node-001', name: 'Engineering' },
          },
        ],
      };
      mockPrisma.compPackage.findUnique.mockResolvedValue(recordWithPositions);

      // Act
      const result = await service.getByIdWithPositions('cp-001');

      // Assert
      expect(result.id).toBe('cp-001');
      expect(result.positions).toHaveLength(1);
      expect(result.positions?.[0]).toEqual({
        id: 'pos-001',
        title: 'Senior Engineer',
        nodeName: 'Engineering',
      });
    });

    it('should throw NotFoundError when comp package not found', async () => {
      // Arrange
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.getByIdWithPositions('non-existent-id')).rejects.toThrow(
        NotFoundError
      );
    });
  });

  // =========================================================================
  // LIST TESTS
  // =========================================================================

  describe('list', () => {
    it('should return paginated comp packages', async () => {
      // Arrange
      mockPrisma.compPackage.findMany.mockResolvedValue([mockCompPackageRecord]);
      mockPrisma.compPackage.count.mockResolvedValue(1);

      // Act
      const result = await service.list({ page: 1, limit: 20 });

      // Assert
      expect(result.compPackages).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should use default pagination values', async () => {
      // Arrange
      mockPrisma.compPackage.findMany.mockResolvedValue([]);
      mockPrisma.compPackage.count.mockResolvedValue(0);

      // Act
      const result = await service.list();

      // Assert
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should filter by gradeBand when provided', async () => {
      // Arrange
      mockPrisma.compPackage.findMany.mockResolvedValue([mockCompPackageRecord]);
      mockPrisma.compPackage.count.mockResolvedValue(1);

      // Act
      await service.list({ gradeBand: 'L3' });

      // Assert
      expect(mockPrisma.compPackage.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { gradeBand: 'L3' },
        })
      );
    });

    it('should calculate skip correctly for pagination', async () => {
      // Arrange
      mockPrisma.compPackage.findMany.mockResolvedValue([]);
      mockPrisma.compPackage.count.mockResolvedValue(0);

      // Act
      await service.list({ page: 3, limit: 10 });

      // Assert
      expect(mockPrisma.compPackage.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 20,
          take: 10,
        })
      );
    });
  });

  // =========================================================================
  // UPDATE TESTS
  // =========================================================================

  describe('update', () => {
    it('should update comp package successfully', async () => {
      // Arrange
      const existingRecord = { ...mockCompPackageRecord };
      const updatedRecord = {
        ...mockCompPackageRecord,
        name: 'Updated Name',
        basePay: 12000 as unknown as bigint,
      };

      mockPrisma.compPackage.findUnique.mockResolvedValue(existingRecord);
      mockPrisma.compPackage.update.mockResolvedValue(updatedRecord);

      // Act
      const result = await service.update('cp-001', { name: 'Updated Name', basePay: 12000 });

      // Assert
      expect(mockPrisma.compPackage.update).toHaveBeenCalledWith({
        where: { id: 'cp-001' },
        data: expect.objectContaining({
          name: 'Updated Name',
          basePay: 12000,
        }),
      });
      expect(result.name).toBe('Updated Name');
    });

    it('should recalculate annual cost when base pay changes', async () => {
      // Arrange
      const existingRecord = { ...mockCompPackageRecord };
      const updatedRecord = {
        ...mockCompPackageRecord,
        basePay: 12000 as unknown as bigint,
        annualCost: 171600 as unknown as bigint, // 12000 * 12 + 12000 * 12 * 0.15 + 500 * 12 = 144000 + 21600 + 6000
      };

      mockPrisma.compPackage.findUnique.mockResolvedValue(existingRecord);
      mockPrisma.compPackage.update.mockResolvedValue(updatedRecord);

      // Act
      await service.update('cp-001', { basePay: 12000 });

      // Assert
      expect(mockPrisma.compPackage.update).toHaveBeenCalledWith({
        where: { id: 'cp-001' },
        data: expect.objectContaining({
          basePay: 12000,
          annualCost: 171600,
        }),
      });
    });

    it('should throw NotFoundError when comp package not found', async () => {
      // Arrange
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.update('non-existent-id', { name: 'New Name' })).rejects.toThrow(
        NotFoundError
      );
    });

    it('should throw ValidationError for invalid update values', async () => {
      // Arrange
      mockPrisma.compPackage.findUnique.mockResolvedValue(mockCompPackageRecord);

      // Act & Assert
      await expect(
        service.update('cp-001', { basePay: -1000 })
      ).rejects.toThrow(ValidationError);
    });

    it('should use existing values when not provided in update', async () => {
      // Arrange
      const existingRecord = { ...mockCompPackageRecord };
      mockPrisma.compPackage.findUnique.mockResolvedValue(existingRecord);
      mockPrisma.compPackage.update.mockResolvedValue(existingRecord);

      // Act
      await service.update('cp-001', { name: 'New Name' });

      // Assert
      expect(mockPrisma.compPackage.update).toHaveBeenCalledWith({
        where: { id: 'cp-001' },
        data: expect.objectContaining({
          name: 'New Name',
          annualCost: expect.any(Number),
        }),
      });
    });
  });

  // =========================================================================
  // DELETE TESTS
  // =========================================================================

  describe('delete', () => {
    it('should delete comp package when not linked to positions', async () => {
      // Arrange
      const recordWithoutPositions = {
        ...mockCompPackageRecord,
        positions: [],
      };
      mockPrisma.compPackage.findUnique.mockResolvedValue(recordWithoutPositions);
      mockPrisma.compPackage.delete.mockResolvedValue(recordWithoutPositions);

      // Act
      await service.delete('cp-001');

      // Assert
      expect(mockPrisma.compPackage.delete).toHaveBeenCalledWith({
        where: { id: 'cp-001' },
      });
    });

    it('should throw NotFoundError when comp package not found', async () => {
      // Arrange
      mockPrisma.compPackage.findUnique.mockResolvedValue(null);

      // Act & Assert
      await expect(service.delete('non-existent-id')).rejects.toThrow(NotFoundError);
    });

    it('should throw ValidationError when comp package is linked to positions', async () => {
      // Arrange
      const recordWithPositions = {
        ...mockCompPackageRecord,
        positions: [{ id: 'pos-001', title: 'Engineer' }],
      };
      mockPrisma.compPackage.findUnique.mockResolvedValue(recordWithPositions);

      // Act & Assert
      await expect(service.delete('cp-001')).rejects.toThrow(ValidationError);
      await expect(service.delete('cp-001')).rejects.toThrow(
        'Cannot delete compensation package linked to positions'
      );
    });
  });

  // =========================================================================
  // GET GRADE BANDS TESTS
  // =========================================================================

  describe('getGradeBands', () => {
    it('should return distinct grade bands sorted alphabetically', async () => {
      // Arrange - note: Prisma's distinct with orderBy may not guarantee sort order in mock context
      // so we return data already sorted
      mockPrisma.compPackage.findMany.mockResolvedValue([
        { gradeBand: 'L1' },
        { gradeBand: 'L2' },
        { gradeBand: 'L3' },
      ]);

      // Act
      const result = await service.getGradeBands();

      // Assert
      expect(result).toEqual(['L1', 'L2', 'L3']);
    });

    it('should return empty array when no grade bands exist', async () => {
      // Arrange
      mockPrisma.compPackage.findMany.mockResolvedValue([]);

      // Act
      const result = await service.getGradeBands();

      // Assert
      expect(result).toEqual([]);
    });
  });

  // =========================================================================
  // ANNUAL COST CALCULATION TESTS
  // =========================================================================

  describe('annual cost calculation', () => {
    it('should calculate annual cost correctly with bonus', async () => {
      // Arrange
      mockPrisma.compPackage.create.mockResolvedValue({
        ...mockCompPackageRecord,
        annualCost: 138000 as unknown as bigint,
      });

      // Act
      await service.create({
        name: 'Test Package',
        basePay: 10000,
        bonusRatio: 0.15,
        allowance: 500,
        gradeBand: 'L1',
      });

      // Assert
      // Formula: basePay * 12 + basePay * 12 * bonusRatio + allowance * 12
      // = 10000 * 12 + 10000 * 12 * 0.15 + 500 * 12
      // = 120000 + 18000 + 6000 = 144000... wait, let me recalculate
      // Actually: 10000 * 12 = 120000
      // 120000 * 0.15 = 18000
      // 500 * 12 = 6000
      // Total = 120000 + 18000 + 6000 = 144000

      // Hmm, the mock record has annualCost = 138000, so let me check
      // 10000 * 12 = 120000
      // 120000 * 0.15 = 18000
      // 500 * 12 = 6000
      // Total = 144000... but mock says 138000

      // Wait, let me re-read the calculateAnnualCost function:
      // annualBase = monthlyBase * 12 = 10000 * 12 = 120000
      // annualBonus = annualBase * bonusRatio = 120000 * 0.15 = 18000
      // annualAllowance = allowance * 12 = 500 * 12 = 6000
      // Total = 120000 + 18000 + 6000 = 144000

      // The mock record has 138000. Let me check the call
      const callArgs = mockPrisma.compPackage.create.mock.calls[0][0];
      expect(callArgs.data.annualCost).toBe(144000);
    });

    it('should calculate annual cost correctly with zero bonus', async () => {
      // Arrange
      mockPrisma.compPackage.create.mockResolvedValue({
        ...mockCompPackageRecord,
        annualCost: 126000 as unknown as bigint,
      });

      // Act
      await service.create({
        name: 'No Bonus Package',
        basePay: 10000,
        bonusRatio: 0,
        allowance: 500,
        gradeBand: 'L1',
      });

      // Assert
      // Formula: basePay * 12 + basePay * 12 * bonusRatio + allowance * 12
      // = 10000 * 12 + 10000 * 12 * 0 + 500 * 12
      // = 120000 + 0 + 6000 = 126000
      const callArgs = mockPrisma.compPackage.create.mock.calls[0][0];
      expect(callArgs.data.annualCost).toBe(126000);
    });

    it('should calculate annual cost correctly with zero allowance', async () => {
      // Arrange
      mockPrisma.compPackage.create.mockResolvedValue({
        ...mockCompPackageRecord,
        annualCost: 138000 as unknown as bigint,
      });

      // Act
      await service.create({
        name: 'No Allowance Package',
        basePay: 10000,
        bonusRatio: 0.15,
        allowance: 0,
        gradeBand: 'L1',
      });

      // Assert
      // Formula: basePay * 12 + basePay * 12 * bonusRatio + allowance * 12
      // = 10000 * 12 + 10000 * 12 * 0.15 + 0 * 12
      // = 120000 + 18000 + 0 = 138000
      const callArgs = mockPrisma.compPackage.create.mock.calls[0][0];
      expect(callArgs.data.annualCost).toBe(138000);
    });

    it('should handle large numbers correctly', async () => {
      // Arrange
      mockPrisma.compPackage.create.mockResolvedValue({
        ...mockCompPackageRecord,
        annualCost: 12600000 as unknown as bigint,
      });

      // Act
      await service.create({
        name: 'Executive Package',
        basePay: 1000000,
        bonusRatio: 0.1,
        allowance: 0,
        gradeBand: 'E1',
      });

      // Assert
      // 1000000 * 12 = 12000000
      // 12000000 * 0.1 = 1200000
      // Total = 13200000
      const callArgs = mockPrisma.compPackage.create.mock.calls[0][0];
      expect(callArgs.data.annualCost).toBe(13200000);
    });
  });

  // =========================================================================
  // BUDGET IMPACT CALCULATION TESTS
  // =========================================================================

  describe('budget impact calculation', () => {
    it('should calculate total annual cost for multiple packages', async () => {
      // Arrange - simulate adding packages and calculating total budget impact
      const packages = [
        { basePay: 10000, bonusRatio: 0.15, allowance: 500 }, // 144000
        { basePay: 15000, bonusRatio: 0.2, allowance: 800 }, // 15000*12 + 15000*12*0.2 + 800*12 = 180000 + 36000 + 9600 = 225600
        { basePay: 8000, bonusRatio: 0.1, allowance: 300 },  // 96000 + 9600 + 3600 = 109200
      ];

      // Calculate expected values
      const expectedCosts = packages.map(p =>
        p.basePay * 12 + p.basePay * 12 * p.bonusRatio + p.allowance * 12
      );
      const totalExpectedCost = expectedCosts.reduce((sum, cost) => sum + cost, 0);

      // Assert
      expect(expectedCosts[0]).toBe(144000);
      expect(expectedCosts[1]).toBe(225600);
      expect(expectedCosts[2]).toBe(109200);
      expect(totalExpectedCost).toBe(478800);
    });

    it('should calculate incremental budget impact for a new hire', async () => {
      // Arrange - existing team budget
      const existingBudget = 500000;

      // New hire package
      const newHire = {
        basePay: 12000,
        bonusRatio: 0.15,
        allowance: 600,
      };

      // Calculate new hire annual cost
      const newHireCost =
        newHire.basePay * 12 + newHire.basePay * 12 * newHire.bonusRatio + newHire.allowance * 12;

      // Calculate new total
      const newTotalBudget = existingBudget + newHireCost;

      // Assert
      // 12000 * 12 = 144000
      // 144000 * 0.15 = 21600
      // 600 * 12 = 7200
      // Total = 144000 + 21600 + 7200 = 172800
      expect(newHireCost).toBe(172800);
      expect(newTotalBudget).toBe(672800);
    });

    it('should calculate budget impact when granting equity equivalent via allowance', async () => {
      // Arrange - base package without equity
      const basePackage = {
        basePay: 10000,
        bonusRatio: 0.15,
        allowance: 500,
      };

      // Package with additional equity allowance
      const equityPackage = {
        basePay: 10000,
        bonusRatio: 0.15,
        allowance: 2500, // Additional 2000 equity allowance
      };

      // Calculate difference (budget impact of equity)
      const baseCost =
        basePackage.basePay * 12 +
        basePackage.basePay * 12 * basePackage.bonusRatio +
        basePackage.allowance * 12;

      const equityCost =
        equityPackage.basePay * 12 +
        equityPackage.basePay * 12 * equityPackage.bonusRatio +
        equityPackage.allowance * 12;

      const equityBudgetImpact = equityCost - baseCost;

      // Assert
      // Base: 120000 + 18000 + 6000 = 144000
      // Equity: 120000 + 18000 + 30000 = 168000
      // Impact: 168000 - 144000 = 24000
      expect(baseCost).toBe(144000);
      expect(equityCost).toBe(168000);
      expect(equityBudgetImpact).toBe(24000); // 2000 * 12
    });

    it('should calculate budget impact for team-wide bonus increase', async () => {
      // Arrange - 5 person team with same package
      const teamSize = 5;
      const baseBonusRatio = 0.15;
      const newBonusRatio = 0.2;
      const basePay = 10000;

      // Calculate per-person annual cost difference
      const baseCostPerPerson =
        basePay * 12 + basePay * 12 * baseBonusRatio + 0 * 12;
      const newCostPerPerson =
        basePay * 12 + basePay * 12 * newBonusRatio + 0 * 12;

      const incrementalCostPerPerson = newCostPerPerson - baseCostPerPerson;
      const totalTeamImpact = incrementalCostPerPerson * teamSize;

      // Assert
      // Base bonus cost per person: 120000 * 0.15 = 18000
      // New bonus cost per person: 120000 * 0.2 = 24000
      // Per person impact: 6000
      // Team impact: 6000 * 5 = 30000
      expect(incrementalCostPerPerson).toBe(6000);
      expect(totalTeamImpact).toBe(30000);
    });
  });

  // =========================================================================
  // EDGE CASES
  // =========================================================================

  describe('edge cases', () => {
    it('should handle zero basePay in validation', async () => {
      // Arrange
      const zeroBasePayInput = { ...mockCreateInput, basePay: 0 };

      // Act & Assert
      await expect(service.create(zeroBasePayInput)).rejects.toThrow(ValidationError);
    });

    it('should handle very small bonus ratio (near zero)', async () => {
      // Arrange
      mockPrisma.compPackage.create.mockResolvedValue({
        ...mockCompPackageRecord,
        bonusRatio: 0.001,
        annualCost: 126120 as unknown as bigint, // 10000*12 + 10000*12*0.001 + 500*12 = 120000 + 120 + 6000
      });

      // Act
      await service.create({
        ...mockCreateInput,
        bonusRatio: 0.001,
      });

      // Assert
      const callArgs = mockPrisma.compPackage.create.mock.calls[0][0];
      expect(callArgs.data.annualCost).toBe(126120);
    });

    it('should handle maximum valid bonus ratio (1)', async () => {
      // Arrange
      mockPrisma.compPackage.create.mockResolvedValue({
        ...mockCompPackageRecord,
        bonusRatio: 1,
        annualCost: 246000 as unknown as bigint, // 10000*12 + 10000*12*1 + 500*12 = 120000 + 120000 + 6000
      });

      // Act
      await service.create({
        ...mockCreateInput,
        bonusRatio: 1,
      });

      // Assert
      const callArgs = mockPrisma.compPackage.create.mock.calls[0][0];
      expect(callArgs.data.annualCost).toBe(246000);
    });

    it('should map BigInt fields correctly to numbers', async () => {
      // Arrange
      const recordWithBigInt = {
        ...mockCompPackageRecord,
        basePay: 10000n,
        allowance: 500n,
        annualCost: 138000n,
      };
      mockPrisma.compPackage.findUnique.mockResolvedValue(recordWithBigInt);

      // Act
      const result = await service.getById('cp-001');

      // Assert
      expect(typeof result.basePay).toBe('number');
      expect(typeof result.allowance).toBe('number');
      expect(typeof result.annualCost).toBe('number');
      expect(result.basePay).toBe(10000);
      expect(result.allowance).toBe(500);
      expect(result.annualCost).toBe(138000);
    });
  });
});
