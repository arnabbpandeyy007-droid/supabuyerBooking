/**
 * Ensures the default roles + permissions + role_permissions exist.
 * Safe to call repeatedly.
 */
import { db } from "@/lib/db"
import { PERMISSIONS, ROLE_PERMISSIONS, type RoleName } from "@/lib/tenant"

export async function ensureRolesSeeded() {
  // Permissions
  for (const code of PERMISSIONS) {
    await db.permission.upsert({
      where: { code },
      update: {},
      create: { code, description: code },
    })
  }

  // Roles
  for (const name of Object.keys(ROLE_PERMISSIONS) as RoleName[]) {
    await db.role.upsert({
      where: { name },
      update: {},
      create: { name, description: `${name} role` },
    })
  }

  // Role <-> Permission links
  for (const [roleName, perms] of Object.entries(ROLE_PERMISSIONS) as [RoleName, typeof PERMISSIONS][]) {
    const role = await db.role.findUnique({ where: { name: roleName } })
    if (!role) continue
    for (const code of perms) {
      const perm = await db.permission.findUnique({ where: { code } })
      if (!perm) continue
      await db.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      })
    }
  }
}
