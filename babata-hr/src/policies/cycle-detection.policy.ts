// Cycle Detection Policy - BabataHR
// Ensures no circular references in position reports-to hierarchy
// Constitution II: Prevents invalid position hierarchies

import { PrismaClient } from '@prisma/client';

export interface PolicyContext {
  intentId?: string;
  actorId?: string;
  positionId?: string;
  nodeId?: string;
}

export interface PolicyResult {
  policy: string;
  passed: boolean;
  blocked: boolean;
  reason?: string;
  details?: {
    cyclePath?: string[];
  };
}

export class CycleDetectionPolicy {
  constructor(private prisma: PrismaClient) {}

  /**
   * Evaluate if changing a position's reportsTo would create a cycle
   */
  async evaluateReportsToChange(
    positionId: string,
    newReportsToId: string | null,
    _context?: PolicyContext
  ): Promise<PolicyResult> {
    if (!newReportsToId) {
      return {
        policy: 'CYCLE_DETECTION_POLICY',
        passed: true,
        blocked: false,
        reason: 'Setting position as root (no reports-to)'
      };
    }

    if (positionId === newReportsToId) {
      return {
        policy: 'CYCLE_DETECTION_POLICY',
        passed: false,
        blocked: true,
        reason: 'A position cannot report to itself',
        details: {
          cyclePath: [positionId, newReportsToId]
        }
      };
    }

    const existingReportsTo = await this.prisma.position.findUnique({
      where: { id: positionId },
      select: { reportsToId: true }
    });

    if (existingReportsTo?.reportsToId === newReportsToId) {
      return {
        policy: 'CYCLE_DETECTION_POLICY',
        passed: true,
        blocked: false,
        reason: 'Reports-to relationship unchanged'
      };
    }

    const cyclePath = await this.detectCycle(positionId, newReportsToId);

    if (cyclePath) {
      return {
        policy: 'CYCLE_DETECTION_POLICY',
        passed: false,
        blocked: true,
        reason: 'This change would create a circular reports-to chain',
        details: {
          cyclePath
        }
      };
    }

    return {
      policy: 'CYCLE_DETECTION_POLICY',
      passed: true,
      blocked: false,
      reason: 'No cycle detected'
    };
  }

  /**
   * Detect if there's a cycle starting from positionId going to newReportsToId
   * Returns the cycle path if found, null otherwise
   */
  private async detectCycle(
    positionId: string,
    newReportsToId: string
  ): Promise<string[] | null> {
    const visited = new Set<string>();
    const path: string[] = [];

    let currentId: string | null = newReportsToId;

    while (currentId) {
      if (visited.has(currentId)) {
        if (currentId === positionId) {
          return [...path, currentId];
        }
        return null;
      }

      if (currentId === positionId) {
        return [...path, currentId];
      }

      visited.add(currentId);
      path.push(currentId);

      const position: { reportsToId: string | null } | null = await this.prisma.position.findUnique({
        where: { id: currentId },
        select: { reportsToId: true }
      });

      if (!position) {
        return null;
      }

      currentId = position.reportsToId;
    }

    return null;
  }

  /**
   * Validate the entire position hierarchy for cycles
   */
  async validateHierarchy(): Promise<{
    valid: boolean;
    cycles: Array<{ positionId: string; chain: string[] }>;
  }> {
    const positions = await this.prisma.position.findMany({
      select: { id: true, reportsToId: true }
    });

    const positionMap = new Map<string, string | null>();
    for (const pos of positions) {
      positionMap.set(pos.id, pos.reportsToId);
    }

    const cycles: Array<{ positionId: string; chain: string[] }> = [];
    const checked = new Set<string>();

    for (const position of positions) {
      if (checked.has(position.id)) continue;

      const visited = new Set<string>();
      const chain: string[] = [];
      let currentId: string | null = position.id;

      while (currentId) {
        if (visited.has(currentId)) {
          const cycleStartIndex = chain.indexOf(currentId);
          if (cycleStartIndex !== -1) {
            cycles.push({
              positionId: position.id,
              chain: chain.slice(cycleStartIndex)
            });
          }
          break;
        }

        visited.add(currentId);
        chain.push(currentId);
        checked.add(currentId);

        currentId = positionMap.get(currentId) ?? null;
      }
    }

    return {
      valid: cycles.length === 0,
      cycles
    };
  }

  /**
   * Get the full reports-to chain for a position
   */
  async getReportsChain(positionId: string): Promise<string[]> {
    const chain: string[] = [];
    const visited = new Set<string>();
    let currentId: string | null = positionId;

    while (currentId) {
      if (visited.has(currentId)) {
        break;
      }

      visited.add(currentId);
      chain.push(currentId);

      const position: { reportsToId: string | null } | null = await this.prisma.position.findUnique({
        where: { id: currentId },
        select: { reportsToId: true }
      });

      if (!position) {
        break;
      }

      currentId = position.reportsToId;
    }

    return chain;
  }

  /**
   * Check if positionId is in the reports chain of potentialDescendantId
   */
  async isInReportsChain(
    positionId: string,
    potentialDescendantId: string
  ): Promise<boolean> {
    const chain = await this.getReportsChain(potentialDescendantId);
    return chain.includes(positionId);
  }
}
