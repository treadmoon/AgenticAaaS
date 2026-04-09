// Zod Validation Schemas for BabataHR

import { z } from 'zod';

// ============================================================================
// Enums
// ============================================================================

export const ActorStatusSchema = z.enum(['ONBOARDING', 'ACTIVE', 'INACTIVE', 'OFFBOARDING', 'TERMINATED']);
export const PositionStatusSchema = z.enum(['VACANT', 'OCCUPIED', 'ARCHIVED']);
export const NodeTypeSchema = z.enum(['COMPANY', 'DIVISION', 'DEPARTMENT', 'TEAM']);
export const IntentTypeSchema = z.enum(['ASSIGN', 'TRANSFER', 'TERMINATE', 'UPDATE_COMP']);
export const IntentStatusSchema = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'EXECUTED', 'CANCELLED']);
export const ExitTypeSchema = z.enum(['voluntary', 'involuntary', 'retirement']);

// ============================================================================
// Actor Schemas
// ============================================================================

export const CreateActorSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  email: z.string().email('Invalid email format'),
  skillTags: z.array(z.string()).optional().default([]),
  status: ActorStatusSchema.optional().default('ONBOARDING')
});

export const UpdateActorSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  email: z.string().email().optional(),
  skillTags: z.array(z.string()).optional(),
  status: ActorStatusSchema.optional()
});

export const ActorIdSchema = z.object({
  actorId: z.string().uuid('Invalid actor ID')
});

// ============================================================================
// Position Schemas
// ============================================================================

export const CreatePositionSchema = z.object({
  title: z.string().min(1, 'Title is required').max(255),
  nodeId: z.string().uuid('Invalid node ID'),
  reportsToId: z.string().uuid().nullable().optional(),
  proxyId: z.string().uuid().nullable().optional(),
  compPackageId: z.string().uuid().nullable().optional(),
  status: PositionStatusSchema.optional().default('VACANT')
});

export const UpdatePositionSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  reportsToId: z.string().uuid().nullable().optional(),
  proxyId: z.string().uuid().nullable().optional(),
  status: PositionStatusSchema.optional()
});

export const PositionIdSchema = z.object({
  positionId: z.string().uuid('Invalid position ID')
});

// ============================================================================
// Node Schemas
// ============================================================================

export const CreateNodeSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  type: NodeTypeSchema,
  parentId: z.string().uuid().nullable().optional(),
  budgetLimit: z.number().positive('Budget limit must be positive'),
  hcQuota: z.number().int().nonnegative('HC quota must be non-negative'),
  managerId: z.string().uuid().nullable().optional()
});

export const UpdateNodeSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  budgetLimit: z.number().positive().optional(),
  hcQuota: z.number().int().nonnegative().optional(),
  managerId: z.string().uuid().nullable().optional()
});

export const NodeIdSchema = z.object({
  nodeId: z.string().uuid('Invalid node ID')
});

// ============================================================================
// CompPackage Schemas
// ============================================================================

export const CreateCompPackageSchema = z.object({
  name: z.string().min(1, 'Name is required').max(255),
  basePay: z.number().positive('Base pay must be positive'),
  bonusRatio: z.number().min(0).max(1, 'Bonus ratio must be between 0 and 1'),
  allowance: z.number().nonnegative('Allowance must be non-negative'),
  gradeBand: z.string().min(1, 'Grade band is required').max(50)
});

export const CompPackageIdSchema = z.object({
  compPackageId: z.string().uuid('Invalid comp package ID')
});

// ============================================================================
// Intent Schemas
// ============================================================================

export const CreateIntentSchema = z.object({
  type: IntentTypeSchema,
  actorId: z.string().uuid('Invalid actor ID'),
  positionId: z.string().uuid().nullable().optional(),
  compPackageId: z.string().uuid().nullable().optional(),
  reason: z.string().max(500, 'Reason must be less than 500 characters').optional(),
  exitType: ExitTypeSchema.optional(),
  proxyId: z.string().uuid().nullable().optional()
});

export const IntentIdSchema = z.object({
  intentId: z.string().uuid('Invalid intent ID')
});

export const UpdateIntentStatusSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'CANCELLED'])
});

// ============================================================================
// Query Schemas
// ============================================================================

export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().optional().default(1),
  limit: z.coerce.number().int().positive().max(100).optional().default(20)
});

export const DateRangeSchema = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional()
});

export const SnapshotQuerySchema = z.object({
  ...PaginationSchema.shape,
  ...DateRangeSchema.shape,
  asOf: z.string().datetime().optional() // ISO datetime for time-travel query
});

export const ActorHistoryQuerySchema = z.object({
  ...DateRangeSchema.shape
});

// ============================================================================
// API Response Schemas
// ============================================================================

export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.unknown()).optional()
  })
});

export const SuccessResponseSchema = <T extends z.ZodType>(dataSchema: T) =>
  z.object({
    data: dataSchema
  });

// ============================================================================
// Event Payload Schemas
// ============================================================================

export const ActorAssignedPayloadSchema = z.object({
  actorId: z.string(),
  positionId: z.string(),
  positionTitle: z.string(),
  nodeName: z.string()
});

export const ActorTransferredPayloadSchema = z.object({
  actorId: z.string(),
  fromPositionId: z.string(),
  toPositionId: z.string(),
  fromPositionTitle: z.string(),
  toPositionTitle: z.string()
});

export const ActorTerminatedPayloadSchema = z.object({
  actorId: z.string(),
  exitType: ExitTypeSchema,
  terminatedAt: z.string(),
  permissionsRevoked: z.number(),
  pendingApprovalsRedirected: z.number()
});

export const CompPackageLinkedPayloadSchema = z.object({
  positionId: z.string(),
  compPackageId: z.string(),
  annualCost: z.number(),
  nodeBudgetRemaining: z.number()
});

// ============================================================================
// Type Exports
// ============================================================================

export type ActorStatus = z.infer<typeof ActorStatusSchema>;
export type PositionStatus = z.infer<typeof PositionStatusSchema>;
export type NodeType = z.infer<typeof NodeTypeSchema>;
export type IntentType = z.infer<typeof IntentTypeSchema>;
export type IntentStatus = z.infer<typeof IntentStatusSchema>;
export type ExitType = z.infer<typeof ExitTypeSchema>;

export type CreateActorInput = z.infer<typeof CreateActorSchema>;
export type UpdateActorInput = z.infer<typeof UpdateActorSchema>;
export type CreatePositionInput = z.infer<typeof CreatePositionSchema>;
export type UpdatePositionInput = z.infer<typeof UpdatePositionSchema>;
export type CreateNodeInput = z.infer<typeof CreateNodeSchema>;
export type UpdateNodeInput = z.infer<typeof UpdateNodeSchema>;
export type CreateCompPackageInput = z.infer<typeof CreateCompPackageSchema>;
export type CreateIntentInput = z.infer<typeof CreateIntentSchema>;
