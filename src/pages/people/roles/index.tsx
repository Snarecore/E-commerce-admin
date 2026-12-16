import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FiEdit2, FiEye, FiPlus, FiTrash2 } from "react-icons/fi";
import toast from "react-hot-toast";
import PageHeader from "../../../components/cards/PageHeader";
import Search from "../../../components/table-components/Search";
import RefreshButton from "../../../components/table-components/RefreshButton";
import TableSkeleton from "../../../components/skeleton/TableSkeleton";
import EmptyState from "../../../components/empty-state/EmptyState";
import ConfirmModal from "../../../components/modals/ConfirmModal";
import { userAtom } from "../../../store/user-store";
import { useAccess, usePermissionCatalog } from "../../../hooks/usePermissions";
import { getErrorMessage } from "../../../services/api-service";
import {
	PERMISSION_QUERY_KEYS,
	deleteRole,
	fetchAdminAccessList,
	fetchRoles,
	getAllPermissionKeys,
	isWithinGrants,
	updateAdminAccess,
	type AccessAssignment,
	type AdminAccessRow,
	type AdminRole,
} from "../../../utils/permission-utils";
import RoleEditor from "./components/RoleEditor";

type Tab = "roles" | "admins";

const chip = "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border";
const iconBtn =
	"border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:border-[var(--primary-color)] cursor-pointer p-1.5 rounded-md transition duration-200 disabled:opacity-40 disabled:cursor-not-allowed";

const AccessChip = ({ admin }: { admin: AdminAccessRow }) => {
	if (admin.superAdmin) return <span className={`${chip} bg-purple-500/10 text-purple-600 border-purple-500/30`}>Super Admin</span>;
	if (admin.role) return <span className={`${chip} bg-sky-500/10 text-sky-600 border-sky-500/30`}>{admin.role.name}</span>;
	return <span className="text-[var(--ui-text-subtle)] text-xs italic">No access</span>;
};

/**
 * Roles & admin access. Roles are named permission sets stored in the backend; admins get
 * access by being assigned a role (or super admin). Every rule is enforced by the backend;
 * this page only reflects the rules so actions that would be refused are disabled up front.
 */
const RolesAndPermissions = () => {
	const [searchParams, setSearchParams] = useSearchParams();
	const tab: Tab = searchParams.get("tab") === "admins" ? "admins" : "roles";
	const editingRoleId = searchParams.get("roleId");

	const me = useAtomValue(userAtom);
	const queryClient = useQueryClient();
	const access = useAccess();
	const canUpdate = access.can("role_management:update");

	const catalogQuery = usePermissionCatalog();
	const catalog = useMemo(() => catalogQuery.data ?? [], [catalogQuery.data]);
	const rolesQuery = useQuery({ queryKey: PERMISSION_QUERY_KEYS.roles, queryFn: fetchRoles });
	const roles = useMemo(() => rolesQuery.data ?? [], [rolesQuery.data]);
	const adminsQuery = useQuery({ queryKey: PERMISSION_QUERY_KEYS.list, queryFn: fetchAdminAccessList, enabled: tab === "admins" });
	const admins = useMemo(() => adminsQuery.data ?? [], [adminsQuery.data]);

	useEffect(() => {
		const err = rolesQuery.error || adminsQuery.error || catalogQuery.error;
		if (err) toast.error(getErrorMessage(err, "Failed to load roles"), { id: "roles-load" });
	}, [rolesQuery.error, adminsQuery.error, catalogQuery.error]);

	// What the signed-in admin may grant: everything as super admin, otherwise only their own keys
	const { superAdmin: actorIsSuper, can, role: myRole } = access;
	const grantable = useMemo<ReadonlySet<string> | null>(() => {
		if (actorIsSuper) return null;
		return new Set(getAllPermissionKeys(catalog).filter((k) => can(k)));
	}, [actorIsSuper, can, catalog]);

	const [search, setSearch] = useState("");
	const [roleToDelete, setRoleToDelete] = useState<AdminRole | null>(null);
	const [pendingAccess, setPendingAccess] = useState<{ admin: AdminAccessRow; assignment: AccessAssignment; label: string } | null>(null);

	const setTab = (next: Tab) => setSearchParams(next === "admins" ? { tab: "admins" } : {});
	const openRole = (id: string | null) => setSearchParams(id ? { roleId: id } : {});

	const invalidateAccess = () => {
		queryClient.invalidateQueries({ queryKey: PERMISSION_QUERY_KEYS.roles });
		queryClient.invalidateQueries({ queryKey: PERMISSION_QUERY_KEYS.list });
	};

	const deleteMutation = useMutation({
		mutationFn: (role: AdminRole) => deleteRole(role.id),
		onSuccess: (_r, role) => {
			toast.success(`Role "${role.name}" deleted`);
			invalidateAccess();
		},
		onError: (e) => toast.error(getErrorMessage(e, "Failed to delete role")),
		onSettled: () => setRoleToDelete(null),
	});

	const accessMutation = useMutation({
		mutationFn: ({ admin, assignment }: { admin: AdminAccessRow; assignment: AccessAssignment }) =>
			updateAdminAccess(admin.id, assignment),
		onSuccess: (_r, { admin }) => {
			toast.success(`Access updated for ${admin.name}`);
			invalidateAccess();
		},
		onError: (e) => toast.error(getErrorMessage(e, "Failed to update access")),
		onSettled: () => setPendingAccess(null),
	});

	/** Why a role cannot be edited by the signed-in admin, or null. Mirrors the backend. */
	const roleBlockReason = (role: AdminRole): string | null => {
		if (!canUpdate) return "You can view roles but not change them (needs Roles & Permissions: update).";
		if (!actorIsSuper && myRole?.id === role.id) return "You cannot edit the role that grants your own access.";
		if (!isWithinGrants(role.permissions, grantable)) return "This role has permissions you don't have, so only a broader admin can change it.";
		return null;
	};

	/** Why an admin's access cannot be changed by the signed-in admin, or null. Mirrors the backend. */
	const adminBlockReason = (admin: AdminAccessRow): string | null => {
		if (!canUpdate) return "You can view admin access but not change it (needs Roles & Permissions: update).";
		if (me?.id && admin.id === me.id) return "You cannot change your own access. Ask another admin.";
		if (admin.superAdmin && !actorIsSuper) return "Only a super admin can change a super admin's access.";
		if (!isWithinGrants(admin.permissions, grantable)) return "This admin has access you don't have.";
		return null;
	};

	// ---------------------------------------------------------------- role editor view
	if (editingRoleId && catalog.length > 0) {
		const role = editingRoleId === "new" ? null : roles.find((r) => r.id === editingRoleId) ?? null;
		if (editingRoleId !== "new" && !role) {
			if (rolesQuery.isLoading) return <TableSkeleton />;
			return <EmptyState title="Role not found" description="It may have been deleted." />;
		}
		const reason = role ? roleBlockReason(role) : canUpdate ? null : "You cannot create roles.";
		return (
			<RoleEditor
				key={editingRoleId}
				role={role}
				catalog={catalog}
				grantable={grantable}
				readOnly={reason !== null}
				readOnlyReason={reason ?? undefined}
				onBack={() => openRole(null)}
			/>
		);
	}

	const q = search.toLowerCase().trim();
	const filteredRoles = roles.filter((r) => !q || r.name.toLowerCase().includes(q) || (r.description || "").toLowerCase().includes(q));
	const filteredAdmins = admins.filter(
		(a) => !q || [a.name, a.email, a.phone, a.role?.name].some((v) => (v || "").toLowerCase().includes(q)),
	);
	const totalKeys = getAllPermissionKeys(catalog).length;
	const tabBtn = (active: boolean) =>
		`px-3 py-1.5 rounded-md text-xs font-semibold transition cursor-pointer ${
			active ? "bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-2xs" : "text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
		}`;

	const accessOptionValue = (a: AdminAccessRow) => (a.superAdmin ? "super" : a.role?.id ?? "none");
	const onAccessSelect = (admin: AdminAccessRow, value: string) => {
		if (value === accessOptionValue(admin)) return;
		if (value === "super") setPendingAccess({ admin, assignment: { superAdmin: true }, label: "Super Admin (every permission)" });
		else if (value === "none") setPendingAccess({ admin, assignment: { roleId: null }, label: "No access" });
		else {
			const role = roles.find((r) => r.id === value);
			if (role) setPendingAccess({ admin, assignment: { roleId: role.id }, label: `the "${role.name}" role` });
		}
	};

	return (
		<div className="flex flex-col gap-3.5">
			<div className="flex items-center justify-between flex-wrap gap-2">
				<PageHeader
					headerTitle="Roles & Admin Access"
					headerDescription="Create roles with module-wise permissions, then assign a role to each admin"
				/>
				<div className="flex items-center gap-2">
					{tab === "roles" && canUpdate && (
						<button
							type="button"
							onClick={() => openRole("new")}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)] cursor-pointer"
						>
							<FiPlus size={12} /> New Role
						</button>
					)}
					<RefreshButton
						onClick={() => (tab === "roles" ? rolesQuery.refetch() : adminsQuery.refetch())}
						loading={tab === "roles" ? rolesQuery.isFetching : adminsQuery.isFetching}
					/>
				</div>
			</div>

			<div className="p-3.5 sm:p-4 bg-[var(--ui-surface)] rounded-md border border-[var(--ui-border)] shadow-sm">
				<div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 mb-3">
					<div className="flex items-center gap-2.5 flex-wrap">
						<div className="flex items-center bg-[var(--ui-surface-muted)] p-0.5 rounded-lg border border-[var(--ui-border)]">
							<button type="button" className={tabBtn(tab === "roles")} onClick={() => setTab("roles")}>
								Roles ({roles.length})
							</button>
							<button type="button" className={tabBtn(tab === "admins")} onClick={() => setTab("admins")}>
								Admins
							</button>
						</div>
						<Search
							searchQuery={search}
							onSearchChange={(v: string) => setSearch(v)}
							placeholder={tab === "roles" ? "Search roles..." : "Search admin name, email, role..."}
						/>
					</div>
				</div>

				{tab === "roles" ? (
					rolesQuery.isLoading || catalogQuery.isLoading ? (
						<TableSkeleton />
					) : rolesQuery.isError ? (
						<EmptyState title="Could not load roles" description={getErrorMessage(rolesQuery.error)} />
					) : filteredRoles.length === 0 ? (
						<EmptyState
							title={q ? "No roles match your search" : "No roles yet"}
							description={q ? "Try a different search." : "Create a role, choose its permissions, then assign it to admins."}
						/>
					) : (
						<div className="w-full overflow-x-auto">
							<table className="w-full text-left border-collapse min-w-[720px]">
								<thead className="bg-[var(--ui-surface-muted)]">
									<tr className="text-[13px] border-b border-[var(--ui-border)]">
										<th className="px-4 py-2.5 font-semibold">Role</th>
										<th className="px-4 py-2.5 font-semibold">Permissions</th>
										<th className="px-4 py-2.5 font-semibold text-center">Admins</th>
										<th className="px-4 py-2.5 font-semibold text-center">Action</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-[var(--ui-border)]">
									{filteredRoles.map((role) => {
										const blocked = roleBlockReason(role);
										return (
											<tr key={role.id} className="hover:bg-[var(--ui-surface-muted)] transition duration-200">
												<td className="px-4 py-2.5">
													<div className="font-bold text-xs">{role.name}</div>
													{role.description && <div className="text-[11px] text-[var(--ui-text-muted)] mt-0.5">{role.description}</div>}
												</td>
												<td className="px-4 py-2.5">
													{role.permissions.length === 0 ? (
														<span className="text-[var(--ui-text-subtle)] text-xs italic">None</span>
													) : (
														<span className={`${chip} bg-sky-500/10 text-sky-600 border-sky-500/30 font-mono`}>
															{role.permissions.length}/{totalKeys}
														</span>
													)}
												</td>
												<td className="px-4 py-2.5 text-center text-xs font-mono">{role.adminCount}</td>
												<td className="px-4 py-2.5">
													<div className="flex items-center justify-center gap-1.5">
														<button type="button" className={iconBtn} onClick={() => openRole(role.id)} title={blocked ?? "Edit role"}>
															{blocked ? <FiEye className="w-3.5 h-3.5" /> : <FiEdit2 className="w-3.5 h-3.5" />}
														</button>
														{!blocked && (
															<button
																type="button"
																className="border border-red-500/30 text-red-500 hover:bg-red-500/10 cursor-pointer p-1.5 rounded-md transition duration-200 disabled:opacity-40 disabled:cursor-not-allowed"
																onClick={() => setRoleToDelete(role)}
																disabled={role.adminCount > 0}
																title={role.adminCount > 0 ? "Assign its admins another role first" : "Delete role"}
															>
																<FiTrash2 className="w-3.5 h-3.5" />
															</button>
														)}
													</div>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)
				) : adminsQuery.isLoading ? (
					<TableSkeleton />
				) : adminsQuery.isError ? (
					<EmptyState title="Could not load admins" description={getErrorMessage(adminsQuery.error)} />
				) : filteredAdmins.length === 0 ? (
					<EmptyState title="No admins found" description="Try adjusting your search criteria." />
				) : (
					<div className="w-full overflow-x-auto">
						<table className="w-full text-left border-collapse min-w-[760px]">
							<thead className="bg-[var(--ui-surface-muted)]">
								<tr className="text-[13px] border-b border-[var(--ui-border)]">
									<th className="px-4 py-2.5 font-semibold">Admin</th>
									<th className="px-4 py-2.5 font-semibold">Email</th>
									<th className="px-4 py-2.5 font-semibold">Access</th>
									<th className="px-4 py-2.5 font-semibold">Change access</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--ui-border)]">
								{filteredAdmins.map((admin) => {
									const blocked = adminBlockReason(admin);
									const isSelf = Boolean(me?.id && admin.id === me.id);
									return (
										<tr key={admin.id} className="hover:bg-[var(--ui-surface-muted)] transition duration-200">
											<td className="px-4 py-2.5">
												<span className="font-bold text-xs">{admin.name || `Admin #${admin.id}`}</span>
												{isSelf && (
													<span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] border border-[var(--ui-border)]">
														You
													</span>
												)}
											</td>
											<td className="px-4 py-2.5 text-xs whitespace-nowrap">{admin.email || "-"}</td>
											<td className="px-4 py-2.5">
												<AccessChip admin={admin} />
											</td>
											<td className="px-4 py-2.5">
												{blocked ? (
													<span className="text-[11px] text-[var(--ui-text-muted)]">{blocked}</span>
												) : (
													<select
														value={accessOptionValue(admin)}
														onChange={(e) => onAccessSelect(admin, e.target.value)}
														disabled={accessMutation.isPending}
														className="px-2.5 py-1 text-xs bg-[var(--ui-surface-muted)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)] cursor-pointer"
													>
														<option value="none">No access</option>
														{roles.map((r) => (
															<option key={r.id} value={r.id} disabled={!isWithinGrants(r.permissions, grantable)}>
																{r.name}
															</option>
														))}
														<option value="super" disabled={!actorIsSuper}>
															Super Admin
														</option>
													</select>
												)}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</div>

			<ConfirmModal
				isOpen={Boolean(roleToDelete)}
				tone="danger"
				title="Delete role?"
				message={`"${roleToDelete?.name}" will be deleted. This cannot be undone.`}
				confirmLabel="Delete role"
				loading={deleteMutation.isPending}
				onConfirm={() => roleToDelete && deleteMutation.mutate(roleToDelete)}
				onClose={() => setRoleToDelete(null)}
			/>

			<ConfirmModal
				isOpen={Boolean(pendingAccess)}
				tone={pendingAccess && "superAdmin" in pendingAccess.assignment ? "danger" : "primary"}
				title="Change admin access?"
				message={
					pendingAccess ? (
						<>
							<b>{pendingAccess.admin.name}</b> will get <b>{pendingAccess.label}</b>. This takes effect on their next request.
						</>
					) : null
				}
				confirmLabel="Change access"
				loading={accessMutation.isPending}
				onConfirm={() => pendingAccess && accessMutation.mutate(pendingAccess)}
				onClose={() => setPendingAccess(null)}
			/>
		</div>
	);
};

export default RolesAndPermissions;
