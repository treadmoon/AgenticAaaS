-- BabataHR Initial Schema Migration
-- BabataHR - Agentic Organization Management System

-- ============================================================================
-- Enums
-- ============================================================================

CREATE TYPE "ActorStatus" AS ENUM ('ONBOARDING', 'ACTIVE', 'INACTIVE', 'OFFBOARDING', 'TERMINATED');
CREATE TYPE "PositionStatus" AS ENUM ('VACANT', 'OCCUPIED', 'ARCHIVED');
CREATE TYPE "NodeType" AS ENUM ('COMPANY', 'DIVISION', 'DEPARTMENT', 'TEAM');
CREATE TYPE "IntentType" AS ENUM ('ASSIGN', 'TRANSFER', 'TERMINATE', 'UPDATE_COMP');
CREATE TYPE "IntentStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'EXECUTED', 'CANCELLED');
CREATE TYPE "ExitType" AS ENUM ('voluntary', 'involuntary', 'retirement');

-- ============================================================================
-- Core Entities
-- ============================================================================

-- Actor: 员工/人员
CREATE TABLE "Actor" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "name" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL UNIQUE,
    "skillTags" TEXT[] NOT NULL DEFAULT '{}',
    "status" "ActorStatus" NOT NULL DEFAULT 'ONBOARDING',
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "currentPositionId" UUID
);

CREATE INDEX "Actor_status_idx" ON "Actor"("status");
CREATE INDEX "Actor_email_idx" ON "Actor"("email");

-- Position: 岗位
CREATE TABLE "Position" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "title" VARCHAR(255) NOT NULL,
    "status" "PositionStatus" NOT NULL DEFAULT 'VACANT',
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "nodeId" UUID NOT NULL,
    "roleId" UUID,
    "reportsToId" UUID,
    "compPackageId" UUID,
    "proxyId" UUID,
    "currentActorId" UUID
);

CREATE INDEX "Position_nodeId_idx" ON "Position"("nodeId");
CREATE INDEX "Position_reportsToId_idx" ON "Position"("reportsToId");
CREATE INDEX "Position_status_idx" ON "Position"("status");

-- Node: 组织节点
CREATE TABLE "Node" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "name" VARCHAR(255) NOT NULL,
    "type" "NodeType" NOT NULL,
    "budgetLimit" DECIMAL(15, 2) NOT NULL,
    "hcQuota" INTEGER NOT NULL,
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "parentId" UUID,
    "managerId" UUID
);

CREATE INDEX "Node_parentId_idx" ON "Node"("parentId");
CREATE INDEX "Node_type_idx" ON "Node"("type");

-- CompPackage: 薪酬套包
CREATE TABLE "CompPackage" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "name" VARCHAR(255) NOT NULL,
    "basePay" DECIMAL(15, 2) NOT NULL,
    "bonusRatio" DECIMAL(5, 4) NOT NULL,
    "allowance" DECIMAL(15, 2) NOT NULL,
    "gradeBand" VARCHAR(50) NOT NULL,
    "annualCost" DECIMAL(15, 2) NOT NULL,
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX "CompPackage_gradeBand_idx" ON "CompPackage"("gradeBand");

-- Intent: 意图单
CREATE TABLE "Intent" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "type" "IntentType" NOT NULL,
    "status" "IntentStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "actorId" UUID NOT NULL,
    "positionId" UUID,
    "compPackageId" UUID,
    "createdById" UUID NOT NULL
);

CREATE INDEX "Intent_actorId_status_idx" ON "Intent"("actorId", "status");
CREATE INDEX "Intent_createdAt_idx" ON "Intent"("createdAt");

-- Event: 事件
CREATE TABLE "Event" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "type" VARCHAR(255) NOT NULL,
    "payload" JSONB NOT NULL,
    "metadata" JSONB,
    "timestamp" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "intentId" UUID NOT NULL,
    "actorId" UUID
);

CREATE INDEX "Event_actorId_timestamp_idx" ON "Event"("actorId", "timestamp");
CREATE INDEX "Event_type_timestamp_idx" ON "Event"("type", "timestamp");
CREATE INDEX "Event_intentId_idx" ON "Event"("intentId");

-- PolicyEvaluation: 策略评估
CREATE TABLE "PolicyEvaluation" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "policy" VARCHAR(255) NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "reason" TEXT,
    "blocked" BOOLEAN NOT NULL DEFAULT FALSE,
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "intentId" UUID NOT NULL
);

CREATE INDEX "PolicyEvaluation_intentId_idx" ON "PolicyEvaluation"("intentId");

-- ============================================================================
-- Event Store Table (for Event Sourcing)
-- ============================================================================

CREATE TABLE "EventStore" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "aggregateId" VARCHAR(255) NOT NULL,
    "aggregateType" VARCHAR(255) NOT NULL,
    "eventType" VARCHAR(255) NOT NULL,
    "payload" JSONB NOT NULL,
    "metadata" JSONB,
    "timestamp" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "version" INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX "EventStore_aggregateId_timestamp_idx" ON "EventStore"("aggregateId", "timestamp");
CREATE INDEX "EventStore_aggregateType_idx" ON "EventStore"("aggregateType");
CREATE INDEX "EventStore_eventType_idx" ON "EventStore"("eventType");

-- ============================================================================
-- Snapshot Table (for Event Sourcing)
-- ============================================================================

CREATE TABLE "Snapshot" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "aggregateId" VARCHAR(255) NOT NULL,
    "aggregateType" VARCHAR(255) NOT NULL,
    "state" JSONB NOT NULL,
    "version" INTEGER NOT NULL,
    "validUntil" TIMESTAMP WITH TIME ZONE,
    "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX "Snapshot_aggregateId_aggregateType_idx" ON "Snapshot"("aggregateId", "aggregateType");
CREATE INDEX "Snapshot_aggregateId_idx" ON "Snapshot"("aggregateId");

-- ============================================================================
-- Foreign Keys
-- ============================================================================

-- Actor -> Position (currentPosition)
ALTER TABLE "Actor" ADD CONSTRAINT "Actor_currentPositionId_fkey"
    FOREIGN KEY ("currentPositionId") REFERENCES "Position"("id");

-- Position -> Node
ALTER TABLE "Position" ADD CONSTRAINT "Position_nodeId_fkey"
    FOREIGN KEY ("nodeId") REFERENCES "Node"("id");

-- Position -> Position (reportsTo)
ALTER TABLE "Position" ADD CONSTRAINT "Position_reportsToId_fkey"
    FOREIGN KEY ("reportsToId") REFERENCES "Position"("id");

-- Position -> CompPackage
ALTER TABLE "Position" ADD CONSTRAINT "Position_compPackageId_fkey"
    FOREIGN KEY ("compPackageId") REFERENCES "CompPackage"("id");

-- Position -> Actor (proxy)
ALTER TABLE "Position" ADD CONSTRAINT "Position_proxyId_fkey"
    FOREIGN KEY ("proxyId") REFERENCES "Actor"("id");

-- Position -> Actor (currentActor)
ALTER TABLE "Position" ADD CONSTRAINT "Position_currentActorId_fkey"
    FOREIGN KEY ("currentActorId") REFERENCES "Actor"("id");

-- Node -> Node (parent)
ALTER TABLE "Node" ADD CONSTRAINT "Node_parentId_fkey"
    FOREIGN KEY ("parentId") REFERENCES "Node"("id");

-- Node -> Actor (manager)
ALTER TABLE "Node" ADD CONSTRAINT "Node_managerId_fkey"
    FOREIGN KEY ("managerId") REFERENCES "Actor"("id");

-- Intent -> Actor
ALTER TABLE "Intent" ADD CONSTRAINT "Intent_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "Actor"("id");

-- Intent -> Position
ALTER TABLE "Intent" ADD CONSTRAINT "Intent_positionId_fkey"
    FOREIGN KEY ("positionId") REFERENCES "Position"("id");

-- Intent -> Actor (createdBy)
ALTER TABLE "Intent" ADD CONSTRAINT "Intent_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "Actor"("id");

-- Event -> Intent
ALTER TABLE "Event" ADD CONSTRAINT "Event_intentId_fkey"
    FOREIGN KEY ("intentId") REFERENCES "Intent"("id");

-- Event -> Actor
ALTER TABLE "Event" ADD CONSTRAINT "Event_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "Actor"("id");

-- PolicyEvaluation -> Intent
ALTER TABLE "PolicyEvaluation" ADD CONSTRAINT "PolicyEvaluation_intentId_fkey"
    FOREIGN KEY ("intentId") REFERENCES "Intent"("id");
