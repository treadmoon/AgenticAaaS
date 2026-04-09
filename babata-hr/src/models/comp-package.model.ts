// CompPackage Model - BabataHR
// Domain model for compensation packages

export interface CompPackage {
  id: string;
  name: string;
  basePay: number;
  bonusRatio: number;
  allowance: number;
  gradeBand: string;
  annualCost: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateCompPackageInput {
  name: string;
  basePay: number;
  bonusRatio: number;
  allowance: number;
  gradeBand: string;
}

export interface UpdateCompPackageInput {
  name?: string;
  basePay?: number;
  bonusRatio?: number;
  allowance?: number;
  gradeBand?: string;
}

export interface CompPackageWithPositions extends CompPackage {
  positions?: {
    id: string;
    title: string;
    nodeName: string;
  }[];
}

/**
 * Calculate annual cost from compensation components
 * Formula: basePay * 12 + basePay * bonusRatio + allowance * 12
 */
export function calculateAnnualCost(basePay: number, bonusRatio: number, allowance: number): number {
  const monthlyBase = basePay;
  const annualBase = monthlyBase * 12;
  const annualBonus = annualBase * bonusRatio;
  const annualAllowance = allowance * 12;

  return Number((annualBase + annualBonus + annualAllowance).toFixed(2));
}

/**
 * Calculate total compensation from annual cost
 */
export function calculateMonthlyCost(annualCost: number): number {
  return Number((annualCost / 12).toFixed(2));
}

/**
 * Validate compensation package values
 */
export function validateCompPackage(input: CreateCompPackageInput): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (input.basePay <= 0) {
    errors.push('Base pay must be positive');
  }

  if (input.bonusRatio < 0 || input.bonusRatio > 1) {
    errors.push('Bonus ratio must be between 0 and 1');
  }

  if (input.allowance < 0) {
    errors.push('Allowance must be non-negative');
  }

  if (!input.gradeBand || input.gradeBand.trim().length === 0) {
    errors.push('Grade band is required');
  }

  return {
    valid: errors.length === 0,
    errors
  };
}
