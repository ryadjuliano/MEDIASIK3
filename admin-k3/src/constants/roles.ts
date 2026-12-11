export const ROLES = {
  SUPER_ADMIN: "super_admin",
  HSE: "hse",
  DISNAKER: "disnaker",
  WELDER: "welder",
  FAMILY: "family",
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ADMIN_PANEL_ROLES: Role[] = [ROLES.SUPER_ADMIN, ROLES.HSE, ROLES.DISNAKER];

export const ROLE_LABELS: Record<string, string> = {
  [ROLES.SUPER_ADMIN]: "Super Admin",
  [ROLES.HSE]: "HSE",
  [ROLES.DISNAKER]: "Disnaker",
  [ROLES.WELDER]: "Welder",
  [ROLES.FAMILY]: "Keluarga",
};
