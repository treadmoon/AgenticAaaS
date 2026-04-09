// Validation Schemas Unit Tests - BabataHR

import { describe, it, expect } from 'vitest';
import {
  ActorStatusSchema,
  PositionStatusSchema,
  NodeTypeSchema,
  IntentTypeSchema,
  IntentStatusSchema,
  ExitTypeSchema,
  CreateActorSchema,
  UpdateActorSchema,
  ActorIdSchema,
  CreatePositionSchema,
  UpdatePositionSchema,
  PositionIdSchema,
  CreateNodeSchema,
  UpdateNodeSchema,
  NodeIdSchema,
  CreateCompPackageSchema,
  CompPackageIdSchema,
  CreateIntentSchema,
  IntentIdSchema,
  UpdateIntentStatusSchema,
  PaginationSchema,
  DateRangeSchema,
  SnapshotQuerySchema,
  ActorHistoryQuerySchema,
  ErrorResponseSchema,
  SuccessResponseSchema,
  ActorAssignedPayloadSchema,
  ActorTransferredPayloadSchema,
  ActorTerminatedPayloadSchema,
  CompPackageLinkedPayloadSchema
} from '../../../src/lib/validation.js';

describe('Validation Schemas', () => {
  // ============================================================================
  // Enum Schemas Tests
  // ============================================================================

  describe('Enum Schemas', () => {
    describe('ActorStatusSchema', () => {
      it('should accept valid actor statuses', () => {
        const validStatuses = ['ONBOARDING', 'ACTIVE', 'INACTIVE', 'OFFBOARDING', 'TERMINATED'];
        validStatuses.forEach(status => {
          expect(ActorStatusSchema.parse(status)).toBe(status);
        });
      });

      it('should reject invalid actor status', () => {
        expect(() => ActorStatusSchema.parse('INVALID')).toThrow();
      });
    });

    describe('PositionStatusSchema', () => {
      it('should accept valid position statuses', () => {
        const validStatuses = ['VACANT', 'OCCUPIED', 'ARCHIVED'];
        validStatuses.forEach(status => {
          expect(PositionStatusSchema.parse(status)).toBe(status);
        });
      });

      it('should reject invalid position status', () => {
        expect(() => PositionStatusSchema.parse('INVALID')).toThrow();
      });
    });

    describe('NodeTypeSchema', () => {
      it('should accept valid node types', () => {
        const validTypes = ['COMPANY', 'DIVISION', 'DEPARTMENT', 'TEAM'];
        validTypes.forEach(type => {
          expect(NodeTypeSchema.parse(type)).toBe(type);
        });
      });

      it('should reject invalid node type', () => {
        expect(() => NodeTypeSchema.parse('INVALID')).toThrow();
      });
    });

    describe('IntentTypeSchema', () => {
      it('should accept valid intent types', () => {
        const validTypes = ['ASSIGN', 'TRANSFER', 'TERMINATE', 'UPDATE_COMP'];
        validTypes.forEach(type => {
          expect(IntentTypeSchema.parse(type)).toBe(type);
        });
      });

      it('should reject invalid intent type', () => {
        expect(() => IntentTypeSchema.parse('INVALID')).toThrow();
      });
    });

    describe('IntentStatusSchema', () => {
      it('should accept valid intent statuses', () => {
        const validStatuses = ['PENDING', 'APPROVED', 'REJECTED', 'EXECUTED', 'CANCELLED'];
        validStatuses.forEach(status => {
          expect(IntentStatusSchema.parse(status)).toBe(status);
        });
      });

      it('should reject invalid intent status', () => {
        expect(() => IntentStatusSchema.parse('INVALID')).toThrow();
      });
    });

    describe('ExitTypeSchema', () => {
      it('should accept valid exit types', () => {
        const validTypes = ['voluntary', 'involuntary', 'retirement'];
        validTypes.forEach(type => {
          expect(ExitTypeSchema.parse(type)).toBe(type);
        });
      });

      it('should reject invalid exit type', () => {
        expect(() => ExitTypeSchema.parse('INVALID')).toThrow();
      });
    });
  });

  // ============================================================================
  // Actor Schemas Tests
  // ============================================================================

  describe('Actor Schemas', () => {
    describe('CreateActorSchema', () => {
      it('should accept valid actor creation input', () => {
        const validInput = {
          name: 'John Doe',
          email: 'john@example.com',
          skillTags: ['typescript', 'node'],
          status: 'ACTIVE'
        };
        const result = CreateActorSchema.parse(validInput);
        expect(result.name).toBe('John Doe');
        expect(result.email).toBe('john@example.com');
        expect(result.skillTags).toEqual(['typescript', 'node']);
        expect(result.status).toBe('ACTIVE');
      });

      it('should apply default values for optional fields', () => {
        const minimalInput = {
          name: 'John Doe',
          email: 'john@example.com'
        };
        const result = CreateActorSchema.parse(minimalInput);
        expect(result.skillTags).toEqual([]);
        expect(result.status).toBe('ONBOARDING');
      });

      it('should reject empty name', () => {
        expect(() => CreateActorSchema.parse({
          name: '',
          email: 'john@example.com'
        })).toThrow();
      });

      it('should reject name that is too long', () => {
        expect(() => CreateActorSchema.parse({
          name: 'a'.repeat(256),
          email: 'john@example.com'
        })).toThrow();
      });

      it('should reject invalid email format', () => {
        expect(() => CreateActorSchema.parse({
          name: 'John Doe',
          email: 'not-an-email'
        })).toThrow();
      });

      it('should reject empty email', () => {
        expect(() => CreateActorSchema.parse({
          name: 'John Doe',
          email: ''
        })).toThrow();
      });
    });

    describe('UpdateActorSchema', () => {
      it('should accept partial updates', () => {
        expect(UpdateActorSchema.parse({ name: 'Jane Doe' })).toEqual({ name: 'Jane Doe' });
        expect(UpdateActorSchema.parse({ email: 'jane@example.com' })).toEqual({ email: 'jane@example.com' });
        expect(UpdateActorSchema.parse({ status: 'ACTIVE' })).toEqual({ status: 'ACTIVE' });
      });

      it('should accept empty object', () => {
        expect(UpdateActorSchema.parse({})).toEqual({});
      });

      it('should reject invalid email', () => {
        expect(() => UpdateActorSchema.parse({ email: 'invalid' })).toThrow();
      });

      it('should reject invalid status', () => {
        expect(() => UpdateActorSchema.parse({ status: 'INVALID' })).toThrow();
      });
    });

    describe('ActorIdSchema', () => {
      it('should accept valid UUID', () => {
        const validUuid = '550e8400-e29b-41d4-a716-446655440000';
        expect(ActorIdSchema.parse({ actorId: validUuid })).toEqual({ actorId: validUuid });
      });

      it('should reject invalid UUID', () => {
        expect(() => ActorIdSchema.parse({ actorId: 'not-a-uuid' })).toThrow();
      });
    });
  });

  // ============================================================================
  // Position Schemas Tests
  // ============================================================================

  describe('Position Schemas', () => {
    const validPositionId = '550e8400-e29b-41d4-a716-446655440000';
    const validNodeId = '660e8400-e29b-41d4-a716-446655440000';

    describe('CreatePositionSchema', () => {
      it('should accept valid position creation input', () => {
        const validInput = {
          title: 'Software Engineer',
          nodeId: validNodeId,
          reportsToId: validPositionId,
          proxyId: validPositionId,
          compPackageId: validPositionId,
          status: 'VACANT'
        };
        const result = CreatePositionSchema.parse(validInput);
        expect(result.title).toBe('Software Engineer');
        expect(result.nodeId).toBe(validNodeId);
      });

      it('should apply default values', () => {
        const minimalInput = {
          title: 'Software Engineer',
          nodeId: validNodeId
        };
        const result = CreatePositionSchema.parse(minimalInput);
        expect(result.status).toBe('VACANT');
      });

      it('should reject empty title', () => {
        expect(() => CreatePositionSchema.parse({
          title: '',
          nodeId: validNodeId
        })).toThrow();
      });

      it('should reject invalid nodeId UUID', () => {
        expect(() => CreatePositionSchema.parse({
          title: 'Engineer',
          nodeId: 'not-a-uuid'
        })).toThrow();
      });
    });

    describe('UpdatePositionSchema', () => {
      it('should accept partial updates', () => {
        expect(UpdatePositionSchema.parse({ title: 'Senior Engineer' })).toEqual({ title: 'Senior Engineer' });
        expect(UpdatePositionSchema.parse({ status: 'ARCHIVED' })).toEqual({ status: 'ARCHIVED' });
      });
    });

    describe('PositionIdSchema', () => {
      it('should accept valid UUID', () => {
        expect(PositionIdSchema.parse({ positionId: validPositionId })).toEqual({ positionId: validPositionId });
      });

      it('should reject invalid UUID', () => {
        expect(() => PositionIdSchema.parse({ positionId: 'invalid' })).toThrow();
      });
    });
  });

  // ============================================================================
  // Node Schemas Tests
  // ============================================================================

  describe('Node Schemas', () => {
    const validNodeId = '550e8400-e29b-41d4-a716-446655440000';

    describe('CreateNodeSchema', () => {
      it('should accept valid node creation input', () => {
        const validInput = {
          name: 'Engineering',
          type: 'DEPARTMENT',
          budgetLimit: 100000,
          hcQuota: 50,
          parentId: validNodeId,
          managerId: validNodeId
        };
        const result = CreateNodeSchema.parse(validInput);
        expect(result.name).toBe('Engineering');
        expect(result.type).toBe('DEPARTMENT');
        expect(result.budgetLimit).toBe(100000);
      });

      it('should reject negative budget limit', () => {
        expect(() => CreateNodeSchema.parse({
          name: 'Engineering',
          type: 'DEPARTMENT',
          budgetLimit: -100,
          hcQuota: 50
        })).toThrow();
      });

      it('should reject negative hcQuota', () => {
        expect(() => CreateNodeSchema.parse({
          name: 'Engineering',
          type: 'DEPARTMENT',
          budgetLimit: 100000,
          hcQuota: -5
        })).toThrow();
      });

      it('should reject invalid node type', () => {
        expect(() => CreateNodeSchema.parse({
          name: 'Engineering',
          type: 'INVALID',
          budgetLimit: 100000,
          hcQuota: 50
        })).toThrow();
      });
    });

    describe('UpdateNodeSchema', () => {
      it('should accept partial updates', () => {
        expect(UpdateNodeSchema.parse({ name: 'New Name' })).toEqual({ name: 'New Name' });
        expect(UpdateNodeSchema.parse({ budgetLimit: 200000 })).toEqual({ budgetLimit: 200000 });
        expect(UpdateNodeSchema.parse({ hcQuota: 100 })).toEqual({ hcQuota: 100 });
      });

      it('should reject negative budget limit', () => {
        expect(() => UpdateNodeSchema.parse({ budgetLimit: -1 })).toThrow();
      });
    });

    describe('NodeIdSchema', () => {
      it('should accept valid UUID', () => {
        expect(NodeIdSchema.parse({ nodeId: validNodeId })).toEqual({ nodeId: validNodeId });
      });

      it('should reject invalid UUID', () => {
        expect(() => NodeIdSchema.parse({ nodeId: 'invalid' })).toThrow();
      });
    });
  });

  // ============================================================================
  // CompPackage Schemas Tests
  // ============================================================================

  describe('CompPackage Schemas', () => {
    const validCompPackageId = '550e8400-e29b-41d4-a716-446655440000';

    describe('CreateCompPackageSchema', () => {
      it('should accept valid comp package creation input', () => {
        const validInput = {
          name: 'Senior Package',
          basePay: 150000,
          bonusRatio: 0.2,
          allowance: 10000,
          gradeBand: 'L5'
        };
        const result = CreateCompPackageSchema.parse(validInput);
        expect(result.name).toBe('Senior Package');
        expect(result.basePay).toBe(150000);
        expect(result.bonusRatio).toBe(0.2);
      });

      it('should reject zero base pay', () => {
        expect(() => CreateCompPackageSchema.parse({
          name: 'Package',
          basePay: 0,
          bonusRatio: 0.1,
          allowance: 1000,
          gradeBand: 'L5'
        })).toThrow();
      });

      it('should reject negative base pay', () => {
        expect(() => CreateCompPackageSchema.parse({
          name: 'Package',
          basePay: -50000,
          bonusRatio: 0.1,
          allowance: 1000,
          gradeBand: 'L5'
        })).toThrow();
      });

      it('should reject bonus ratio greater than 1', () => {
        expect(() => CreateCompPackageSchema.parse({
          name: 'Package',
          basePay: 100000,
          bonusRatio: 1.5,
          allowance: 1000,
          gradeBand: 'L5'
        })).toThrow();
      });

      it('should reject negative bonus ratio', () => {
        expect(() => CreateCompPackageSchema.parse({
          name: 'Package',
          basePay: 100000,
          bonusRatio: -0.1,
          allowance: 1000,
          gradeBand: 'L5'
        })).toThrow();
      });

      it('should reject negative allowance', () => {
        expect(() => CreateCompPackageSchema.parse({
          name: 'Package',
          basePay: 100000,
          bonusRatio: 0.1,
          allowance: -500,
          gradeBand: 'L5'
        })).toThrow();
      });
    });

    describe('CompPackageIdSchema', () => {
      it('should accept valid UUID', () => {
        expect(CompPackageIdSchema.parse({ compPackageId: validCompPackageId })).toEqual({ compPackageId: validCompPackageId });
      });

      it('should reject invalid UUID', () => {
        expect(() => CompPackageIdSchema.parse({ compPackageId: 'invalid' })).toThrow();
      });
    });
  });

  // ============================================================================
  // Intent Schemas Tests
  // ============================================================================

  describe('Intent Schemas', () => {
    const validIntentId = '550e8400-e29b-41d4-a716-446655440000';
    const validActorId = '660e8400-e29b-41d4-a716-446655440000';
    const validPositionId = '770e8400-e29b-41d4-a716-446655440000';

    describe('CreateIntentSchema', () => {
      it('should accept valid intent creation input', () => {
        const validInput = {
          type: 'ASSIGN',
          actorId: validActorId,
          positionId: validPositionId,
          reason: 'Promotion',
          exitType: 'voluntary',
          proxyId: validActorId
        };
        const result = CreateIntentSchema.parse(validInput);
        expect(result.type).toBe('ASSIGN');
        expect(result.actorId).toBe(validActorId);
      });

      it('should accept intent without optional fields', () => {
        const minimalInput = {
          type: 'TERMINATE',
          actorId: validActorId
        };
        const result = CreateIntentSchema.parse(minimalInput);
        expect(result.type).toBe('TERMINATE');
      });

      it('should reject reason longer than 500 characters', () => {
        expect(() => CreateIntentSchema.parse({
          type: 'ASSIGN',
          actorId: validActorId,
          reason: 'a'.repeat(501)
        })).toThrow();
      });

      it('should accept reason at 500 characters', () => {
        const result = CreateIntentSchema.parse({
          type: 'ASSIGN',
          actorId: validActorId,
          reason: 'a'.repeat(500)
        });
        expect(result.reason).toHaveLength(500);
      });
    });

    describe('IntentIdSchema', () => {
      it('should accept valid UUID', () => {
        expect(IntentIdSchema.parse({ intentId: validIntentId })).toEqual({ intentId: validIntentId });
      });

      it('should reject invalid UUID', () => {
        expect(() => IntentIdSchema.parse({ intentId: 'invalid' })).toThrow();
      });
    });

    describe('UpdateIntentStatusSchema', () => {
      it('should accept APPROVED status', () => {
        expect(UpdateIntentStatusSchema.parse({ status: 'APPROVED' })).toEqual({ status: 'APPROVED' });
      });

      it('should accept REJECTED status', () => {
        expect(UpdateIntentStatusSchema.parse({ status: 'REJECTED' })).toEqual({ status: 'REJECTED' });
      });

      it('should accept CANCELLED status', () => {
        expect(UpdateIntentStatusSchema.parse({ status: 'CANCELLED' })).toEqual({ status: 'CANCELLED' });
      });

      it('should reject PENDING status', () => {
        expect(() => UpdateIntentStatusSchema.parse({ status: 'PENDING' })).toThrow();
      });

      it('should reject EXECUTED status', () => {
        expect(() => UpdateIntentStatusSchema.parse({ status: 'EXECUTED' })).toThrow();
      });
    });
  });

  // ============================================================================
  // Query Schemas Tests
  // ============================================================================

  describe('Query Schemas', () => {
    describe('PaginationSchema', () => {
      it('should apply default values', () => {
        const result = PaginationSchema.parse({});
        expect(result.page).toBe(1);
        expect(result.limit).toBe(20);
      });

      it('should accept valid pagination', () => {
        expect(PaginationSchema.parse({ page: 5, limit: 50 })).toEqual({ page: 5, limit: 50 });
      });

      it('should coerce string values to numbers', () => {
        const result = PaginationSchema.parse({ page: '10', limit: '25' });
        expect(result.page).toBe(10);
        expect(result.limit).toBe(25);
      });

      it('should reject page less than 1', () => {
        expect(() => PaginationSchema.parse({ page: 0 })).toThrow();
      });

      it('should reject limit greater than 100', () => {
        expect(() => PaginationSchema.parse({ limit: 101 })).toThrow();
      });
    });

    describe('DateRangeSchema', () => {
      it('should accept valid date range', () => {
        const result = DateRangeSchema.parse({
          from: '2024-01-01',
          to: '2024-12-31'
        });
        expect(result.from).toBeInstanceOf(Date);
        expect(result.to).toBeInstanceOf(Date);
      });

      it('should accept empty object', () => {
        expect(DateRangeSchema.parse({})).toEqual({});
      });
    });

    describe('SnapshotQuerySchema', () => {
      it('should merge PaginationSchema and DateRangeSchema', () => {
        const result = SnapshotQuerySchema.parse({
          page: 2,
          limit: 50,
          from: '2024-01-01'
        });
        expect(result.page).toBe(2);
        expect(result.limit).toBe(50);
        expect(result.from).toBeInstanceOf(Date);
      });

      it('should accept asOf datetime', () => {
        const result = SnapshotQuerySchema.parse({
          asOf: '2024-06-15T10:30:00Z'
        });
        expect(result.asOf).toBe('2024-06-15T10:30:00Z');
      });
    });

    describe('ActorHistoryQuerySchema', () => {
      it('should accept date range for actor history', () => {
        const result = ActorHistoryQuerySchema.parse({
          from: '2024-01-01',
          to: '2024-12-31'
        });
        expect(result.from).toBeInstanceOf(Date);
        expect(result.to).toBeInstanceOf(Date);
      });
    });
  });

  // ============================================================================
  // Response Schemas Tests
  // ============================================================================

  describe('Response Schemas', () => {
    describe('ErrorResponseSchema', () => {
      it('should accept valid error response', () => {
        const errorResponse = {
          error: {
            code: 'NOT_FOUND',
            message: 'Actor not found',
            details: { id: '123' }
          }
        };
        const result = ErrorResponseSchema.parse(errorResponse);
        expect(result.error.code).toBe('NOT_FOUND');
      });

      it('should reject response without error object', () => {
        expect(() => ErrorResponseSchema.parse({})).toThrow();
      });
    });

    describe('SuccessResponseSchema', () => {
      it('should wrap data schema correctly', () => {
        const SuccessUserSchema = SuccessResponseSchema(
          CreateActorSchema
        );
        const result = SuccessUserSchema.parse({
          data: {
            name: 'John Doe',
            email: 'john@example.com'
          }
        });
        expect(result.data.name).toBe('John Doe');
      });
    });
  });

  // ============================================================================
  // Event Payload Schemas Tests
  // ============================================================================

  describe('Event Payload Schemas', () => {
    describe('ActorAssignedPayloadSchema', () => {
      it('should accept valid payload', () => {
        const payload = {
          actorId: '550e8400-e29b-41d4-a716-446655440000',
          positionId: '660e8400-e29b-41d4-a716-446655440000',
          positionTitle: 'Engineer',
          nodeName: 'Engineering'
        };
        const result = ActorAssignedPayloadSchema.parse(payload);
        expect(result.actorId).toBe(payload.actorId);
      });

      it('should reject missing fields', () => {
        expect(() => ActorAssignedPayloadSchema.parse({
          actorId: '550e8400-e29b-41d4-a716-446655440000'
        })).toThrow();
      });
    });

    describe('ActorTransferredPayloadSchema', () => {
      it('should accept valid payload', () => {
        const payload = {
          actorId: '550e8400-e29b-41d4-a716-446655440000',
          fromPositionId: '660e8400-e29b-41d4-a716-446655440000',
          toPositionId: '770e8400-e29b-41d4-a716-446655440000',
          fromPositionTitle: 'Engineer',
          toPositionTitle: 'Senior Engineer'
        };
        const result = ActorTransferredPayloadSchema.parse(payload);
        expect(result.fromPositionTitle).toBe('Engineer');
      });
    });

    describe('ActorTerminatedPayloadSchema', () => {
      it('should accept valid payload', () => {
        const payload = {
          actorId: '550e8400-e29b-41d4-a716-446655440000',
          exitType: 'voluntary',
          terminatedAt: '2024-06-15T10:00:00Z',
          permissionsRevoked: 5,
          pendingApprovalsRedirected: 2
        };
        const result = ActorTerminatedPayloadSchema.parse(payload);
        expect(result.exitType).toBe('voluntary');
      });
    });

    describe('CompPackageLinkedPayloadSchema', () => {
      it('should accept valid payload', () => {
        const payload = {
          positionId: '550e8400-e29b-41d4-a716-446655440000',
          compPackageId: '660e8400-e29b-41d4-a716-446655440000',
          annualCost: 200000,
          nodeBudgetRemaining: 500000
        };
        const result = CompPackageLinkedPayloadSchema.parse(payload);
        expect(result.annualCost).toBe(200000);
      });
    });
  });

  // ============================================================================
  // Type Inference Tests
  // ============================================================================

  describe('Type Inference', () => {
    it('should infer ActorStatus type correctly', () => {
      const status: 'ONBOARDING' | 'ACTIVE' | 'INACTIVE' | 'OFFBOARDING' | 'TERMINATED' = 'ACTIVE';
      expect(ActorStatusSchema.parse(status)).toBe('ACTIVE');
    });

    it('should infer PositionStatus type correctly', () => {
      const status: 'VACANT' | 'OCCUPIED' | 'ARCHIVED' = 'VACANT';
      expect(PositionStatusSchema.parse(status)).toBe('VACANT');
    });

    it('should infer NodeType type correctly', () => {
      const type: 'COMPANY' | 'DIVISION' | 'DEPARTMENT' | 'TEAM' = 'DEPARTMENT';
      expect(NodeTypeSchema.parse(type)).toBe('DEPARTMENT');
    });
  });
});
