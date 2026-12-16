// Values of user.access

// Roles a super admin can assign; all of them can log in to the dashboard
export const ASSIGNABLE_ROLES = ['supervisor', 'om_lead', 'project_manager', 'admin', 'viewer'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

export const SUPER_ADMIN_ROLE = 'super-admin';

// Every role that gets dashboard (Admin) access in JwtAuthGuard
export const DASHBOARD_ROLES: string[] = [...ASSIGNABLE_ROLES, SUPER_ADMIN_ROLE];

// Older value still on existing rows; listed and deletable, but no longer assignable
export const LEGACY_ROLES = ['employee'] as const;

// Users the paginated list, export, dropdown and delete work on (never super-admin)
export const MANAGED_ROLES: string[] = [...ASSIGNABLE_ROLES, ...LEGACY_ROLES];

export const ROLE_LABELS: Record<string, string> = {
  supervisor: 'Supervisor',
  om_lead: 'O&M Lead',
  project_manager: 'Project Manager',
  admin: 'Admin',
  viewer: 'Viewer',
  employee: 'Employee',
  'super-admin': 'Super Admin',
};
