# RBAC Specification - BabataHR

## Overview

Role-Based Access Control (RBAC) system with 4 roles and 30+ permissions.

---

## Roles

| Role | Description |
|------|-------------|
| `ADMIN` | Full system access |
| `HR` | HR department: manages actors, positions, nodes, intents, knowledge base |
| `MANAGER` | Team management: views org, approves team intents |
| `EMPLOYEE` | Default: views org, creates intents, accesses knowledge (read-only) |

---

## Permissions

### Actor Permissions
| Permission | ADMIN | HR | MANAGER | EMPLOYEE |
|------------|-------|-----|---------|----------|
| VIEW_ACTORS | Y | Y | Y (team) | Y (self) |
| CREATE_ACTOR | Y | Y | N | N |
| EDIT_ACTOR | Y | Y | Y (team) | N |
| DELETE_ACTOR | Y | N | N | N |
| ASSIGN_ACTOR_POSITION | Y | Y | N | N |
| EDIT_ACTOR_STATUS | Y | Y | N | N |

### Position Permissions
| Permission | ADMIN | HR | MANAGER | EMPLOYEE |
|------------|-------|-----|---------|----------|
| VIEW_POSITIONS | Y | Y | Y | Y |
| CREATE_POSITION | Y | Y | N | N |
| EDIT_POSITION | Y | Y | N | N |
| DELETE_POSITION | Y | N | N | N |

### Node Permissions
| Permission | ADMIN | HR | MANAGER | EMPLOYEE |
|------------|-------|-----|---------|----------|
| VIEW_NODES | Y | Y | Y | Y |
| CREATE_NODE | Y | Y | N | N |
| EDIT_NODE | Y | Y | N | N |
| DELETE_NODE | Y | N | N | N |

### Intent Permissions
| Permission | ADMIN | HR | MANAGER | EMPLOYEE |
|------------|-------|-----|---------|----------|
| VIEW_INTENTS | Y | Y | Y | Y (own) |
| CREATE_INTENT | Y | Y | Y | Y |
| APPROVE_INTENT | Y | Y | Y (team) | N |
| REJECT_INTENT | Y | Y | Y (team) | N |
| EXECUTE_INTENT | Y | Y | N | N |
| CANCEL_INTENT | Y | Y | Y | Y (own) |

### Knowledge Permissions
| Permission | ADMIN | HR | MANAGER | EMPLOYEE |
|------------|-------|-----|---------|----------|
| VIEW_KNOWLEDGE | Y | Y | Y | Y |
| CREATE_KNOWLEDGE | Y | Y | N | N |
| EDIT_KNOWLEDGE | Y | Y | N | N |
| DELETE_KNOWLEDGE | Y | N | N | N |

### Org & Approval Permissions
| Permission | ADMIN | HR | MANAGER | EMPLOYEE |
|------------|-------|-----|---------|----------|
| VIEW_ORG | Y | Y | Y | Y |
| MANAGE_DEPARTMENTS | Y | Y | N | N |
| MANAGE_JOB_LEVELS | Y | Y | N | N |
| VIEW_APPROVALS | Y | Y | Y (team) | N |
| APPROVE | Y | Y | Y (team) | N |
| REJECT | Y | Y | Y (team) | N |

---

## Database Schema Additions

```prisma
model Role {
  id          String   @id @default(uuid())
  name        RoleName @unique
  description String?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  actorRoles       ActorRole[]
  rolePermissions  RolePermission[]
}

enum RoleName {
  ADMIN
  HR
  MANAGER
  EMPLOYEE
}

model Permission {
  id          String   @id @default(uuid())
  name        String   @unique
  description String?
  createdAt   DateTime @default(now())

  rolePermissions  RolePermission[]
}

model ActorRole {
  id        String   @id @default(uuid())
  actorId   String
  roleId    String
  createdAt DateTime @default(now())

  actor  Actor  @relation(fields: [actorId], references: [id], onDelete: Cascade)
  role   Role   @relation(fields: [roleId], references: [id], onDelete: Cascade)

  @@unique([actorId, roleId])
}

model RolePermission {
  id           String   @id @default(uuid())
  roleId       String
  permissionId String
  createdAt    DateTime @default(now())

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@unique([roleId, permissionId])
}
```

---

## Implementation Tasks

### Phase 1: Database Foundation
1. Add Role, Permission, ActorRole, RolePermission models to schema.prisma
2. Create Prisma migration
3. Create seed script with all roles and permissions

### Phase 2: Backend
4. Create `src/services/rbac.service.ts`
5. Update JWT payload to include permissions array
6. Add `requirePermission()` and `requireRole()` middleware
7. Add permission guards to all protected routes

### Phase 3: Frontend
8. Update AuthContext with permissions array
9. Create `usePermissions` hook
10. Create `PermissionGuard` component
11. Update Sidebar to filter nav items by permissions
12. Update App.tsx with PermissionRoute
13. Add permission guards to all admin pages (Employees, Knowledge, Org, Approvals)

---

## File Manifest

### New Files
- `prisma/migrations/xxx_add_rbac_tables.sql`
- `prisma/seed.ts` - RBAC seed data
- `src/services/rbac.service.ts` - RBAC business logic
- `frontend/src/hooks/usePermissions.ts` - Permission hook
- `frontend/src/components/PermissionGuard.tsx` - Permission wrapper

### Modified Files
- `prisma/schema.prisma` - Add RBAC models
- `src/api/index.ts` - Update JWT types
- `src/api/middleware/auth.ts` - Add requirePermission/requireRole
- `src/api/routes/auth.ts` - Include permissions in JWT
- `src/api/routes/*.ts` - Add permission guards
- `frontend/src/contexts/AuthContext.tsx` - Add permissions to User
- `frontend/src/App.tsx` - Add PermissionRoute
- `frontend/src/components/Sidebar.tsx` - Filter nav by permissions
- `frontend/src/pages/admin/**/*.tsx` - Add permission guards

---

## Success Criteria

- [ ] Database migration creates RBAC tables
- [ ] Seed script populates 4 roles with correct permissions
- [ ] Login returns JWT with role and permissions array
- [ ] Backend returns 403 for unauthorized requests
- [ ] Frontend Sidebar shows/hides nav based on permissions
- [ ] All action buttons respect permission guards
- [ ] All 722 tests still pass
