import { deleteData, getData, patchData, postData, putData } from "../services/api-service";

/**
 * Admin access is role-based and lives in the backend database; the backend enforces every
 * request (PermissionsGuard) and every rule about who may grant what. This module is the
 * panel's only client for it:
 *
 * - GET    /admin-permissions/catalog   the module/action matrix (single source of truth)
 * - GET    /admin-permissions/me        the signed-in admin's own access
 * - GET    /admin-permissions           every admin with their role (role_management:read)
 * - PUT    /admin-permissions/:userId   assign a role, super admin, or no access (role_management:update)
 * - GET    /roles                       roles with their permissions and admin counts
 * - POST   /roles, PATCH /roles/:id, DELETE /roles/:id
 *
 * A permission key is `<module>:<action>`. A super admin passes every check; any other admin
 * has exactly the keys of their role, and nothing without one.
 */

export type CrudAction = "read" | "create" | "update" | "delete";

export interface PermissionModule {
	id: string;
	name: string;
	description: string;
	section: string;
	actions: CrudAction[];
}

export interface RoleRef {
	id: string;
	name: string;
}

export interface MyAccess {
	superAdmin: boolean;
	role: RoleRef | null;
	permissions: string[];
}

export interface AdminAccessRow {
	id: string;
	name: string;
	email: string;
	phone: string;
	superAdmin: boolean;
	role: RoleRef | null;
	/** Effective keys; empty for a super admin, who has all of them. */
	permissions: string[];
}

export interface AdminRole {
	id: string;
	name: string;
	description: string | null;
	permissions: string[];
	adminCount: number;
	createdAt: string;
	updatedAt: string;
}

export interface RoleInput {
	name: string;
	description?: string | null;
	permissions: string[];
}

/** What an admin's access becomes. */
export type AccessAssignment = { superAdmin: true } | { roleId: string | null };

export const PERMISSION_QUERY_KEYS = {
	catalog: ["admin-permissions", "catalog"],
	me: ["admin-permissions", "me"],
	list: ["admin-permissions", "list"],
	roles: ["admin-roles"],
} as const;

interface Envelope<T> {
	statusCode?: number;
	message?: string;
	data: T;
}

export const fetchPermissionCatalog = async (): Promise<PermissionModule[]> =>
	(await getData<Envelope<PermissionModule[]>>({ url: "admin-permissions/catalog" })).data ?? [];

export const fetchMyAccess = async (): Promise<MyAccess> => {
	const res = await getData<Envelope<MyAccess>>({ url: "admin-permissions/me" });
	return {
		superAdmin: Boolean(res.data?.superAdmin),
		role: res.data?.role ?? null,
		permissions: res.data?.permissions ?? [],
	};
};

export const fetchAdminAccessList = async (): Promise<AdminAccessRow[]> =>
	(await getData<Envelope<AdminAccessRow[]>>({ url: "admin-permissions" })).data ?? [];

export const updateAdminAccess = async (userId: string, assignment: AccessAssignment) =>
	(await putData<Envelope<AdminAccessRow>>({ url: `admin-permissions/${userId}`, body: assignment })).data;

export const fetchRoles = async (): Promise<AdminRole[]> => (await getData<Envelope<AdminRole[]>>({ url: "roles" })).data ?? [];

export const createRole = async (input: RoleInput): Promise<AdminRole> =>
	(await postData<Envelope<AdminRole>>({ url: "roles", body: { ...input } })).data;

export const updateRole = async (id: string, input: Partial<RoleInput>): Promise<AdminRole> =>
	(await patchData<Envelope<AdminRole>>({ url: `roles/${id}`, body: { ...input } })).data;

export const deleteRole = async (id: string): Promise<void> => {
	await deleteData({ url: `roles/${id}` });
};

/* ------------------------------------------------------------------ */
/* Catalog helpers                                                     */
/* ------------------------------------------------------------------ */

export const buildPermissionKey = (moduleId: string, action: CrudAction): string => `${moduleId}:${action}`;

export const getAllPermissionKeys = (catalog: PermissionModule[]): string[] =>
	catalog.flatMap((m) => m.actions.map((a) => buildPermissionKey(m.id, a)));

export const getReadOnlyPermissionKeys = (catalog: PermissionModule[]): string[] =>
	catalog.filter((m) => m.actions.includes("read")).map((m) => buildPermissionKey(m.id, "read"));

/** Keys for the given modules, optionally limited to some actions. Modules or actions the catalog lacks are skipped. */
export const keysForModules = (catalog: PermissionModule[], ids: string[], actions?: CrudAction[]): string[] =>
	catalog
		.filter((m) => ids.includes(m.id))
		.flatMap((m) => m.actions.filter((a) => !actions || actions.includes(a)).map((a) => buildPermissionKey(m.id, a)));

/** Whether every key is within the actor's grants (null = super admin, may grant anything). */
export const isWithinGrants = (keys: readonly string[], grantable: ReadonlySet<string> | null): boolean =>
	grantable === null || keys.every((k) => grantable.has(k));
