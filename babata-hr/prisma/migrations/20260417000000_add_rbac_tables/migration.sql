-- Add RBAC tables
CREATE TABLE "Role" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Permission" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL UNIQUE,
    "description" TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "ActorRole" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "actorId" UUID NOT NULL REFERENCES "Actor"("id") ON DELETE CASCADE,
    "roleId" UUID NOT NULL REFERENCES "Role"("id") ON DELETE CASCADE,
    "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("actorId", "roleId")
);

CREATE TABLE "RolePermission" (
    "id" UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    "roleId" UUID NOT NULL REFERENCES "Role"("id") ON DELETE CASCADE,
    "permissionId" UUID NOT NULL REFERENCES "Permission"("id") ON DELETE CASCADE,
    "createdAt" TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE("roleId", "permissionId")
);

CREATE INDEX "ActorRole_actorId_idx" ON "ActorRole"("actorId");
CREATE INDEX "ActorRole_roleId_idx" ON "ActorRole"("roleId");
CREATE INDEX "RolePermission_roleId_idx" ON "RolePermission"("roleId");
CREATE INDEX "RolePermission_permissionId_idx" ON "RolePermission"("permissionId");

-- Seed RBAC data
INSERT INTO "Role" (name, description) VALUES
    ('ADMIN', 'Full system access'),
    ('HR', 'HR department access'),
    ('MANAGER', 'Team management access'),
    ('EMPLOYEE', 'Default employee access')
ON CONFLICT (name) DO NOTHING;

INSERT INTO "Permission" (name, description) VALUES
    ('VIEW_ACTORS', 'View actor list and details'),
    ('CREATE_ACTOR', 'Create new actors'),
    ('EDIT_ACTOR', 'Edit actor details'),
    ('DELETE_ACTOR', 'Delete actors'),
    ('ASSIGN_ACTOR_POSITION', 'Assign actor to position'),
    ('EDIT_ACTOR_STATUS', 'Change actor employment status'),
    ('VIEW_POSITIONS', 'View position list and details'),
    ('CREATE_POSITION', 'Create new positions'),
    ('EDIT_POSITION', 'Edit position details'),
    ('DELETE_POSITION', 'Delete positions'),
    ('VIEW_NODES', 'View organization nodes'),
    ('CREATE_NODE', 'Create organization nodes'),
    ('EDIT_NODE', 'Edit node details'),
    ('DELETE_NODE', 'Delete nodes'),
    ('VIEW_INTENTS', 'View intent list and details'),
    ('CREATE_INTENT', 'Create new intents'),
    ('APPROVE_INTENT', 'Approve pending intents'),
    ('REJECT_INTENT', 'Reject pending intents'),
    ('EXECUTE_INTENT', 'Execute approved intents'),
    ('CANCEL_INTENT', 'Cancel intents'),
    ('VIEW_KNOWLEDGE', 'View knowledge base articles'),
    ('CREATE_KNOWLEDGE', 'Create knowledge base articles'),
    ('EDIT_KNOWLEDGE', 'Edit knowledge base articles'),
    ('DELETE_KNOWLEDGE', 'Delete knowledge base articles'),
    ('VIEW_ORG', 'View organization structure'),
    ('MANAGE_DEPARTMENTS', 'Create/edit/delete departments'),
    ('MANAGE_JOB_LEVELS', 'Create/edit/delete job levels'),
    ('VIEW_APPROVALS', 'View approval queue'),
    ('APPROVE', 'Approve requests'),
    ('REJECT', 'Reject requests')
ON CONFLICT (name) DO NOTHING;

-- Get role IDs
WITH admin_role AS (SELECT id FROM "Role" WHERE name = 'ADMIN'),
     hr_role AS (SELECT id FROM "Role" WHERE name = 'HR'),
     manager_role AS (SELECT id FROM "Role" WHERE name = 'MANAGER'),
     employee_role AS (SELECT id FROM "Role" WHERE name = 'EMPLOYEE')
-- Assign all permissions to ADMIN
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT admin_role.id, p.id FROM admin_role, "Permission" p
ON CONFLICT DO NOTHING;

-- Assign HR permissions
WITH hr_role AS (SELECT id FROM "Role" WHERE name = 'HR')
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT hr_role.id, p.id FROM hr_role, "Permission" p
WHERE p.name IN (
    'VIEW_ACTORS', 'CREATE_ACTOR', 'EDIT_ACTOR', 'ASSIGN_ACTOR_POSITION', 'EDIT_ACTOR_STATUS',
    'VIEW_POSITIONS', 'CREATE_POSITION', 'EDIT_POSITION',
    'VIEW_NODES', 'CREATE_NODE', 'EDIT_NODE',
    'VIEW_INTENTS', 'CREATE_INTENT', 'APPROVE_INTENT', 'REJECT_INTENT', 'EXECUTE_INTENT', 'CANCEL_INTENT',
    'VIEW_KNOWLEDGE', 'CREATE_KNOWLEDGE', 'EDIT_KNOWLEDGE', 'DELETE_KNOWLEDGE',
    'VIEW_ORG', 'MANAGE_DEPARTMENTS', 'MANAGE_JOB_LEVELS',
    'VIEW_APPROVALS', 'APPROVE', 'REJECT'
)
ON CONFLICT DO NOTHING;

-- Assign MANAGER permissions
WITH manager_role AS (SELECT id FROM "Role" WHERE name = 'MANAGER')
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT manager_role.id, p.id FROM manager_role, "Permission" p
WHERE p.name IN (
    'VIEW_ACTORS', 'EDIT_ACTOR',
    'VIEW_POSITIONS', 'VIEW_NODES',
    'VIEW_INTENTS', 'CREATE_INTENT', 'APPROVE_INTENT', 'REJECT_INTENT', 'CANCEL_INTENT',
    'VIEW_KNOWLEDGE',
    'VIEW_ORG',
    'VIEW_APPROVALS', 'APPROVE', 'REJECT'
)
ON CONFLICT DO NOTHING;

-- Assign EMPLOYEE permissions
WITH employee_role AS (SELECT id FROM "Role" WHERE name = 'EMPLOYEE')
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT employee_role.id, p.id FROM employee_role, "Permission" p
WHERE p.name IN (
    'VIEW_ACTORS',
    'VIEW_POSITIONS', 'VIEW_NODES',
    'VIEW_INTENTS', 'CREATE_INTENT', 'CANCEL_INTENT',
    'VIEW_KNOWLEDGE',
    'VIEW_ORG'
)
ON CONFLICT DO NOTHING;
