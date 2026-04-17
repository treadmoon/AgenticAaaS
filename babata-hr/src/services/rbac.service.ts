// RBAC Service - BabataHR
import { PrismaClient, RoleName } from '@prisma/client';

const prisma = new PrismaClient();

// Permission definitions
const PERMISSIONS = {
  // Actor permissions
  VIEW_ACTORS: 'View actor list and details',
  CREATE_ACTOR: 'Create new actors',
  EDIT_ACTOR: 'Edit actor details',
  DELETE_ACTOR: 'Delete actors',
  ASSIGN_ACTOR_POSITION: 'Assign actor to position',
  EDIT_ACTOR_STATUS: 'Change actor employment status',

  // Position permissions
  VIEW_POSITIONS: 'View position list and details',
  CREATE_POSITION: 'Create new positions',
  EDIT_POSITION: 'Edit position details',
  DELETE_POSITION: 'Delete positions',

  // Node permissions
  VIEW_NODES: 'View organization nodes',
  CREATE_NODE: 'Create organization nodes',
  EDIT_NODE: 'Edit node details',
  DELETE_NODE: 'Delete nodes',

  // Intent permissions
  VIEW_INTENTS: 'View intent list and details',
  CREATE_INTENT: 'Create new intents',
  APPROVE_INTENT: 'Approve pending intents',
  REJECT_INTENT: 'Reject pending intents',
  EXECUTE_INTENT: 'Execute approved intents',
  CANCEL_INTENT: 'Cancel intents',

  // Knowledge permissions
  VIEW_KNOWLEDGE: 'View knowledge base articles',
  CREATE_KNOWLEDGE: 'Create knowledge base articles',
  EDIT_KNOWLEDGE: 'Edit knowledge base articles',
  DELETE_KNOWLEDGE: 'Delete knowledge base articles',

  // Org permissions
  VIEW_ORG: 'View organization structure',
  MANAGE_DEPARTMENTS: 'Create/edit/delete departments',
  MANAGE_JOB_LEVELS: 'Create/edit/delete job levels',

  // Approval permissions
  VIEW_APPROVALS: 'View approval queue',
  APPROVE: 'Approve requests',
  REJECT: 'Reject requests',
} as const;

export type PermissionName = keyof typeof PERMISSIONS;

// Role-Permission mapping
const ROLE_PERMISSIONS: Record<RoleName, PermissionName[]> = {
  ADMIN: Object.keys(PERMISSIONS) as PermissionName[], // All permissions
  HR: [
    'VIEW_ACTORS', 'CREATE_ACTOR', 'EDIT_ACTOR', 'ASSIGN_ACTOR_POSITION', 'EDIT_ACTOR_STATUS',
    'VIEW_POSITIONS', 'CREATE_POSITION', 'EDIT_POSITION',
    'VIEW_NODES', 'CREATE_NODE', 'EDIT_NODE',
    'VIEW_INTENTS', 'CREATE_INTENT', 'APPROVE_INTENT', 'REJECT_INTENT', 'EXECUTE_INTENT', 'CANCEL_INTENT',
    'VIEW_KNOWLEDGE', 'CREATE_KNOWLEDGE', 'EDIT_KNOWLEDGE', 'DELETE_KNOWLEDGE',
    'VIEW_ORG', 'MANAGE_DEPARTMENTS', 'MANAGE_JOB_LEVELS',
    'VIEW_APPROVALS', 'APPROVE', 'REJECT',
  ],
  MANAGER: [
    'VIEW_ACTORS', 'EDIT_ACTOR', // team only - enforced at route level
    'VIEW_POSITIONS', 'VIEW_NODES',
    'VIEW_INTENTS', 'CREATE_INTENT', 'APPROVE_INTENT', 'REJECT_INTENT', 'CANCEL_INTENT',
    'VIEW_KNOWLEDGE',
    'VIEW_ORG',
    'VIEW_APPROVALS', 'APPROVE', 'REJECT', // team only - enforced at route level
  ],
  EMPLOYEE: [
    'VIEW_ACTORS', // self only - enforced at route level
    'VIEW_POSITIONS', 'VIEW_NODES',
    'VIEW_INTENTS', 'CREATE_INTENT', 'CANCEL_INTENT', // own only
    'VIEW_KNOWLEDGE',
    'VIEW_ORG',
  ],
};

export class RbacService {
  /**
   * Get all roles by actor ID
   */
  async getRolesByActorId(actorId: string): Promise<RoleName[]> {
    const actorRoles = await prisma.actorRole.findMany({
      where: { actorId },
      include: { role: true },
    });
    return actorRoles.map((ar) => ar.role.name as RoleName);
  }

  /**
   * Get all permissions for an actor (derived from their roles)
   */
  async getPermissionsByActorId(actorId: string): Promise<PermissionName[]> {
    const actorRoles = await prisma.actorRole.findMany({
      where: { actorId },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    const permissions = new Set<PermissionName>();
    for (const ar of actorRoles) {
      for (const rp of ar.role.rolePermissions) {
        permissions.add(rp.permission.name as PermissionName);
      }
    }
    return Array.from(permissions);
  }

  /**
   * Get role names and permissions for JWT payload
   */
  async getAuthData(actorId: string): Promise<{ role: RoleName; permissions: PermissionName[] } | null> {
    const roles = await this.getRolesByActorId(actorId);
    if (roles.length === 0) return null;

    // Use highest privilege role for JWT
    const role = this.getHighestRole(roles);
    const permissions = ROLE_PERMISSIONS[role];

    return { role, permissions };
  }

  /**
   * Assign a role to an actor
   */
  async assignRole(actorId: string, roleName: RoleName): Promise<void> {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) throw new Error(`Role '${roleName}' not found`);

    await prisma.actorRole.upsert({
      where: { actorId_roleId: { actorId, roleId: role.id } },
      update: {},
      create: { actorId, roleId: role.id },
    });
  }

  /**
   * Remove a role from an actor
   */
  async removeRole(actorId: string, roleName: RoleName): Promise<void> {
    const role = await prisma.role.findUnique({ where: { name: roleName } });
    if (!role) return;

    await prisma.actorRole.deleteMany({
      where: { actorId, roleId: role.id },
    });
  }

  /**
   * Check if actor has a specific permission
   */
  async hasPermission(actorId: string, permission: PermissionName): Promise<boolean> {
    // ADMIN has all permissions
    const roles = await this.getRolesByActorId(actorId);
    if (roles.includes('ADMIN')) return true;

    const permissions = await this.getPermissionsByActorId(actorId);
    return permissions.includes(permission);
  }

  /**
   * Check if actor has one of the specified roles
   */
  async hasRole(actorId: string, ...checkRoles: RoleName[]): Promise<boolean> {
    const roles = await this.getRolesByActorId(actorId);
    return roles.some((r) => checkRoles.includes(r));
  }

  /**
   * Seed roles and permissions into database
   */
  async seed(): Promise<void> {
    console.log('Seeding RBAC data...');

    // Create roles
    const roles: Record<RoleName, { id: string }> = {} as Record<RoleName, { id: string }>;
    for (const roleName of Object.keys(ROLE_PERMISSIONS) as RoleName[]) {
      const role = await prisma.role.upsert({
        where: { name: roleName },
        update: {},
        create: {
          name: roleName,
          description: this.getRoleDescription(roleName),
        },
      });
      roles[roleName] = role;
    }

    // Create permissions
    const permissions: Record<string, { id: string }> = {};
    for (const [name, description] of Object.entries(PERMISSIONS)) {
      const permission = await prisma.permission.upsert({
        where: { name },
        update: {},
        create: { name, description },
      });
      permissions[name] = permission;
    }

    // Assign permissions to roles
    for (const [roleName, perms] of Object.entries(ROLE_PERMISSIONS)) {
      const role = roles[roleName as RoleName];
      for (const permName of perms) {
        const permission = permissions[permName];
        if (permission) {
          await prisma.rolePermission.upsert({
            where: {
              roleId_permissionId: { roleId: role.id, permissionId: permission.id },
            },
            update: {},
            create: { roleId: role.id, permissionId: permission.id },
          });
        }
      }
    }

    console.log('RBAC seeding complete');
  }

  private getRoleDescription(roleName: RoleName): string {
    const descriptions: Record<RoleName, string> = {
      ADMIN: 'Full system access',
      HR: 'HR department access - manages actors, positions, nodes, intents, knowledge base',
      MANAGER: 'Team management access - views org, approves team intents',
      EMPLOYEE: 'Default employee access - views org, creates intents, read-only knowledge',
    };
    return descriptions[roleName];
  }

  private getHighestRole(roles: RoleName[]): RoleName {
    const priority: RoleName[] = ['ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];
    for (const r of priority) {
      if (roles.includes(r)) return r;
    }
    return 'EMPLOYEE';
  }
}

export const rbacService = new RbacService();
export { PERMISSIONS, ROLE_PERMISSIONS };
