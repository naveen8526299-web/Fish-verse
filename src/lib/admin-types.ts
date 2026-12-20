export type AdminRole =
  | "super_admin"
  | "admin"
  | "ops_manager"
  | "customer_care"
  | "finance"
  | "content_manager";

export const ADMIN_ROLES: AdminRole[] = [
  "super_admin",
  "admin",
  "ops_manager",
  "customer_care",
  "finance",
  "content_manager",
];

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  ops_manager: "Ops Manager",
  customer_care: "Customer Care",
  finance: "Finance",
  content_manager: "Content Manager",
};

export type AdminResource =
  | "overview"
  | "shops"
  | "orders"
  | "customers"
  | "catalogue"
  | "finance"
  | "delivery"
  | "support"
  | "offers"
  | "content"
  | "reviews"
  | "analytics"
  | "settings"
  | "alerts"
  | "audit_logs"
  | "admin_users";

export const ADMIN_RESOURCES: AdminResource[] = [
  "overview",
  "shops",
  "orders",
  "customers",
  "catalogue",
  "finance",
  "delivery",
  "support",
  "offers",
  "content",
  "reviews",
  "analytics",
  "settings",
  "alerts",
  "audit_logs",
  "admin_users",
];

export type PermissionAction =
  | "view"
  | "create"
  | "update"
  | "delete"
  | "export"
  | "unmask_pii";

export interface RolePermission {
  role: AdminRole;
  resource: AdminResource;
  can_view: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
  can_export: boolean;
  can_unmask_pii: boolean;
}

export interface AdminSessionUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  active: boolean;
  totpEnabled: boolean;
  aal: "aal1" | "aal2";
  readOnlySupport: boolean;
  permissions: RolePermission[];
  idleWarnMinutes: number;
  idleLogoutMinutes: number;
}

export const COIMBATORE_CENTER = {
  label: "Gandhipuram, Coimbatore, Tamil Nadu 641012",
  pincode: "641012",
  lat: 11.01827,
  lng: 76.96777,
};

export function csvSafeCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(csvSafeCell).join(","),
    ...rows.map((r) => r.map(csvSafeCell).join(",")),
  ];
  return lines.join("\r\n");
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const csv = buildCsv(headers, rows);
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function maskPhoneNumber(phone: string): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 4) return "+91 ••••• ••••";
  const tail = digits.slice(-4);
  return `+91 ••••• •${tail}`;
}

export function maskStreetAddress(address: string, area: string, pincode: string): string {
  const safeArea = (area || "Gandhipuram").trim();
  const safePin = (pincode || "641012").trim();
  if (!address) return `••••, ${safeArea}, ${safePin}`;
  return `••••, ${safeArea}, ${safePin}`;
}

export function hasPerm(
  permissions: RolePermission[] | undefined,
  resource: AdminResource,
  action: PermissionAction
): boolean {
  if (!permissions) return false;
  const p = permissions.find((r) => r.resource === resource);
  if (!p) return false;
  switch (action) {
    case "view":
      return p.can_view;
    case "create":
      return p.can_create;
    case "update":
      return p.can_update;
    case "delete":
      return p.can_delete;
    case "export":
      return p.can_export;
    case "unmask_pii":
      return p.can_unmask_pii;
  }
}

export function buildDefaultPermissions(): RolePermission[] {
  const rows: RolePermission[] = [];
  for (const role of ADMIN_ROLES) {
    for (const resource of ADMIN_RESOURCES) {
      let can_view = false;
      let can_create = false;
      let can_update = false;
      let can_delete = false;
      let can_export = false;
      let can_unmask_pii = false;

      if (role === "super_admin") {
        can_view = true;
        can_create = true;
        can_update = true;
        can_delete = resource !== "audit_logs";
        can_export = true;
        can_unmask_pii = true;
      } else if (role === "admin") {
        const isRestricted = resource === "admin_users";
        can_view = !isRestricted;
        can_create = !isRestricted && resource !== "audit_logs";
        can_update = !isRestricted && resource !== "audit_logs";
        can_delete = !isRestricted && resource !== "audit_logs" && resource !== "settings";
        can_export = !isRestricted;
        can_unmask_pii = resource === "orders" || resource === "customers" || resource === "support";
      } else if (role === "ops_manager") {
        const viewSet: AdminResource[] = [
          "overview",
          "shops",
          "orders",
          "customers",
          "catalogue",
          "delivery",
          "alerts",
          "analytics",
          "reviews",
        ];
        const writeSet: AdminResource[] = ["shops", "orders", "catalogue", "delivery", "alerts"];
        can_view = viewSet.includes(resource);
        can_create = writeSet.includes(resource);
        can_update = writeSet.includes(resource);
        can_export = ["orders", "shops", "delivery", "analytics"].includes(resource);
        can_unmask_pii = resource === "orders" || resource === "delivery";
      } else if (role === "customer_care") {
        const viewSet: AdminResource[] = [
          "overview",
          "orders",
          "customers",
          "support",
          "reviews",
          "alerts",
          "shops",
        ];
        const writeSet: AdminResource[] = ["support", "orders", "reviews"];
        can_view = viewSet.includes(resource);
        can_create = resource === "support";
        can_update = writeSet.includes(resource);
        can_export = resource === "support";
        can_unmask_pii = resource === "customers" || resource === "orders" || resource === "support";
      } else if (role === "finance") {
        const viewSet: AdminResource[] = [
          "overview",
          "finance",
          "orders",
          "shops",
          "analytics",
          "audit_logs",
        ];
        can_view = viewSet.includes(resource);
        can_create = resource === "finance";
        can_update = resource === "finance";
        can_export = ["finance", "orders", "analytics", "audit_logs"].includes(resource);
        can_unmask_pii = false;
      } else if (role === "content_manager") {
        const viewSet: AdminResource[] = [
          "overview",
          "content",
          "offers",
          "catalogue",
          "reviews",
        ];
        can_view = viewSet.includes(resource);
        can_create = ["content", "offers", "catalogue"].includes(resource);
        can_update = ["content", "offers", "catalogue", "reviews"].includes(resource);
        can_delete = ["content", "offers"].includes(resource);
        can_export = ["offers", "content"].includes(resource);
        can_unmask_pii = false;
      }

      rows.push({
        role,
        resource,
        can_view,
        can_create,
        can_update,
        can_delete,
        can_export,
        can_unmask_pii,
      });
    }
  }
  return rows;
}
