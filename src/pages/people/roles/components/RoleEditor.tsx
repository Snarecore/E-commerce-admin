import React, { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
	FaArrowLeft,
	FaChevronDown,
	FaChevronRight,
	FaFilter,
	FaSearch,
	FaTimes,
	FaUserCog,
	FaExclamationTriangle,
} from "react-icons/fa";
import {
	PERMISSION_QUERY_KEYS,
	buildPermissionKey,
	getAllPermissionKeys,
	getReadOnlyPermissionKeys,
	keysForModules,
	createRole,
	updateRole,
	type AdminRole,
	type CrudAction,
	type PermissionModule,
} from "../../../../utils/permission-utils";
import { getErrorMessage } from "../../../../services/api-service";

/* ------------------------------------------------------------------ */
/* CRUD column styling                                                 */
/* ------------------------------------------------------------------ */

interface CrudColumnDef {
	action: CrudAction;
	label: string;
	standardName: string;
	badgeClass: string;
	activeBadgeClass: string;
	activeCardClass: string;
	checkboxClass: string;
}

// Translucent tints so the same classes read well in both light and dark themes
const CRUD_COLUMNS: CrudColumnDef[] = [
	{
		action: "read",
		label: "Read",
		standardName: "Can View",
		badgeClass: "bg-blue-500/5 text-blue-600 border-blue-500/25",
		activeBadgeClass: "bg-blue-500/15 text-blue-600 border-blue-500/60 shadow-2xs",
		activeCardClass: "bg-blue-500/10 border-blue-500/50 text-[var(--ui-text)] shadow-2xs",
		checkboxClass: "accent-blue-600",
	},
	{
		action: "create",
		label: "Create",
		standardName: "Can Create",
		badgeClass: "bg-emerald-500/5 text-emerald-600 border-emerald-500/25",
		activeBadgeClass: "bg-emerald-500/15 text-emerald-600 border-emerald-500/60 shadow-2xs",
		activeCardClass: "bg-emerald-500/10 border-emerald-500/50 text-[var(--ui-text)] shadow-2xs",
		checkboxClass: "accent-emerald-600",
	},
	{
		action: "update",
		label: "Update",
		standardName: "Can Update",
		badgeClass: "bg-amber-500/5 text-amber-600 border-amber-500/25",
		activeBadgeClass: "bg-amber-500/15 text-amber-600 border-amber-500/60 shadow-2xs",
		activeCardClass: "bg-amber-500/10 border-amber-500/50 text-[var(--ui-text)] shadow-2xs",
		checkboxClass: "accent-amber-500",
	},
	{
		action: "delete",
		label: "Delete",
		standardName: "Can Delete",
		badgeClass: "bg-rose-500/5 text-rose-600 border-rose-500/25",
		activeBadgeClass: "bg-rose-500/15 text-rose-600 border-rose-500/60 shadow-2xs",
		activeCardClass: "bg-rose-500/10 border-rose-500/50 text-[var(--ui-text)] shadow-2xs",
		checkboxClass: "accent-rose-600",
	},
];

const INACTIVE_CARD =
	"bg-[var(--ui-surface-muted)] border-[var(--ui-border)] text-[var(--ui-text)] hover:border-[var(--ui-border-strong)]";

/* ------------------------------------------------------------------ */
/* Indeterminate checkbox                                              */
/* ------------------------------------------------------------------ */

interface IndeterminateCheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange"> {
	checked: boolean;
	indeterminate?: boolean;
	onChange: () => void;
}

const IndeterminateCheckbox = ({ checked, indeterminate = false, onChange, className = "", ...rest }: IndeterminateCheckboxProps) => {
	const ref = useRef<HTMLInputElement>(null);
	useEffect(() => {
		if (ref.current) ref.current.indeterminate = !checked && indeterminate;
	}, [checked, indeterminate]);
	return <input ref={ref} type="checkbox" checked={checked} onChange={onChange} className={`rounded cursor-pointer ${className}`} {...rest} />;
};

/* ------------------------------------------------------------------ */
/* Presets                                                             */
/* ------------------------------------------------------------------ */

// Presets name modules, not keys, and resolve against the live catalog, so a preset never
// produces a key the backend would reject.
const PRESETS: Record<string, { label: string; keys: (catalog: PermissionModule[]) => string[] }> = {
	full: { label: "Every Permission", keys: getAllPermissionKeys },
	readonly: { label: "Read Only", keys: getReadOnlyPermissionKeys },
	order_manager: {
		label: "Order Manager",
		keys: (c) => [
			...keysForModules(c, ["dashboard", "orders", "incomplete_checkout", "courier", "payments", "chat"]),
			...keysForModules(c, ["users", "coupons", "product"], ["read"]),
		],
	},
	inventory_manager: {
		label: "Inventory Manager",
		keys: (c) =>
			keysForModules(c, ["dashboard", "category", "product", "product_review", "stock_adjustment", "stock_ledger", "low_stock", "product_meta"]),
	},
};

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

interface RoleEditorProps {
	/** The role to edit, or null to create a new one. */
	role: AdminRole | null;
	/** The module/action matrix from GET /admin-permissions/catalog. */
	catalog: PermissionModule[];
	/** Keys the signed-in admin may grant; null for a super admin, who may grant anything. */
	grantable: ReadonlySet<string> | null;
	/** Shown but not editable (no role_management:update, the admin's own role, or a broader role). */
	readOnly: boolean;
	readOnlyReason?: string;
	onBack: () => void;
}

/**
 * Creates or edits a role: its name, description and module/action permission matrix.
 * Saving changes the access of every admin holding the role at once. The backend validates
 * every key and refuses anything beyond the signed-in admin's own access; the matrix only
 * mirrors that so the admin is not surprised.
 */
const RoleEditor = ({ role, catalog, grantable, readOnly, readOnlyReason, onBack }: RoleEditorProps) => {
	const PERMISSION_MODULES = catalog;
	const queryClient = useQueryClient();
	const isGrantable = (key: string) => grantable === null || grantable.has(key);

	const [name, setName] = useState(role?.name ?? "");
	const [description, setDescription] = useState(role?.description ?? "");
	const [selected, setSelected] = useState<string[]>(role?.permissions ?? []);
	const isEditing = role !== null;
	const locked = readOnly;
	const [searchQuery, setSearchQuery] = useState("");
	const [filterStatus, setFilterStatus] = useState<"all" | "configured" | "unconfigured">("all");
	const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

	const selectedSet = useMemo(() => new Set(selected), [selected]);
	const isChecked = (modId: string, act: CrudAction) => selectedSet.has(buildPermissionKey(modId, act));

	const addKeys = (keys: string[]) =>
		setSelected((prev) => Array.from(new Set([...prev, ...keys.filter(isGrantable)])));
	const removeKeys = (keys: string[]) => setSelected((prev) => prev.filter((k) => !keys.includes(k)));

	const toggleSingle = (modId: string, act: CrudAction) => {
		const key = buildPermissionKey(modId, act);
		// Removing is always allowed; adding only what the signed-in admin holds
		setSelected((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : isGrantable(key) ? [...prev, key] : prev));
	};

	const toggleRowAll = (mod: PermissionModule) => {
		const keys = mod.actions.map((a) => buildPermissionKey(mod.id, a));
		if (keys.every((k) => selectedSet.has(k))) removeKeys(keys);
		else addKeys(keys);
	};

	const columnKeys = (action: CrudAction) =>
		PERMISSION_MODULES.filter((m) => m.actions.includes(action)).map((m) => buildPermissionKey(m.id, action));
	const isColumnAll = (action: CrudAction) => columnKeys(action).every((k) => selectedSet.has(k));
	const isColumnSome = (action: CrudAction) => columnKeys(action).some((k) => selectedSet.has(k));
	const toggleColumnAll = (action: CrudAction) => {
		const keys = columnKeys(action);
		if (isColumnAll(action)) removeKeys(keys);
		else addKeys(keys);
	};

	const allKeys = useMemo(() => getAllPermissionKeys(catalog), [catalog]);
	const isAllChecked = allKeys.every((k) => selectedSet.has(k));
	const toggleAll = () => setSelected(isAllChecked ? [] : allKeys.filter(isGrantable));
	// Keys the target holds that the signed-in admin cannot grant; the backend refuses to save them
	const ungrantableSelected = selected.filter((k) => !isGrantable(k));

	const moduleCheckedCounts = useMemo(() => {
		const counts: Record<string, number> = {};
		PERMISSION_MODULES.forEach((m) => {
			counts[m.id] = m.actions.filter((a) => selectedSet.has(buildPermissionKey(m.id, a))).length;
		});
		return counts;
	}, [selectedSet, PERMISSION_MODULES]);

	const configuredCount = PERMISSION_MODULES.filter((m) => moduleCheckedCounts[m.id] > 0).length;
	const unconfiguredCount = PERMISSION_MODULES.length - configuredCount;

	const groupedSections = useMemo(() => {
		const q = searchQuery.toLowerCase().trim();
		const map: Record<string, PermissionModule[]> = {};
		PERMISSION_MODULES.forEach((mod) => {
			const count = moduleCheckedCounts[mod.id];
			if (filterStatus === "configured" && count === 0) return;
			if (filterStatus === "unconfigured" && count > 0) return;
			if (q) {
				const hit =
					mod.name.toLowerCase().includes(q) ||
					mod.section.toLowerCase().includes(q) ||
					mod.description.toLowerCase().includes(q) ||
					mod.actions.some((a) => a.includes(q));
				if (!hit) return;
			}
			(map[mod.section] ||= []).push(mod);
		});
		return map;
	}, [searchQuery, filterStatus, moduleCheckedCounts, PERMISSION_MODULES]);

	const allSections = useMemo(() => Array.from(new Set(PERMISSION_MODULES.map((m) => m.section))), [PERMISSION_MODULES]);
	const allCollapsed = allSections.every((s) => collapsed[s]);
	const toggleAllSections = () =>
		setCollapsed(allCollapsed ? {} : Object.fromEntries(allSections.map((s) => [s, true])));

	const saveMutation = useMutation({
		mutationFn: () => {
			const input = { name: name.trim(), description: description.trim() || null, permissions: selected };
			return role ? updateRole(role.id, input) : createRole(input);
		},
		onSuccess: (saved) => {
			toast.success(isEditing ? `Role "${saved.name}" saved` : `Role "${saved.name}" created`);
			queryClient.invalidateQueries({ queryKey: PERMISSION_QUERY_KEYS.roles });
			queryClient.invalidateQueries({ queryKey: PERMISSION_QUERY_KEYS.list });
			queryClient.invalidateQueries({ queryKey: PERMISSION_QUERY_KEYS.me });
			onBack();
		},
		onError: (e) => toast.error(getErrorMessage(e, "Failed to save role")),
	});
	const isSaving = saveMutation.isPending;

	const handleSave = () => {
		if (locked) return;
		if (name.trim().length < 2) {
			toast.error("Give the role a name (at least 2 characters).");
			return;
		}
		if (ungrantableSelected.length > 0) {
			toast.error("Remove the permissions you cannot grant (marked in red) before saving.");
			return;
		}
		saveMutation.mutate();
	};

	const chipBase =
		"px-2 py-0.5 rounded-md text-[11px] font-semibold flex items-center gap-1.5 border transition-all cursor-pointer select-none whitespace-nowrap shadow-2xs";
	const filterBtn = (active: boolean) =>
		`px-2.5 py-0.5 rounded-md transition-all cursor-pointer flex items-center gap-1.5 ${
			active ? "bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-2xs" : "text-[var(--ui-text-muted)] hover:text-[var(--ui-text)]"
		}`;

	return (
		<div className="flex flex-col gap-3.5 text-xs w-full">
			<div className="p-3.5 sm:p-4 rounded-xl bg-[var(--ui-surface)] border border-[var(--ui-border)] shadow-2xs flex flex-col gap-3">
				{/* Row 1: back, title, preset selector */}
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 border-b border-[var(--ui-border)] pb-2.5">
					<div className="flex items-center gap-2 sm:gap-2.5 flex-wrap">
						<button
							type="button"
							onClick={onBack}
							className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-sunken)] text-[var(--ui-text)] transition-colors cursor-pointer"
							title="Back to Roles"
						>
							<FaArrowLeft size={10} />
							<span>Back</span>
						</button>
						<div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ui-text)]">
							<FaUserCog className="text-[var(--primary-color)] text-xs shrink-0" />
							<span className="whitespace-nowrap">{isEditing ? `Edit role: ${role?.name}` : "New role"}</span>
						</div>
						{isEditing && (role?.adminCount ?? 0) > 0 && (
							<span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--ui-surface-muted)] text-[var(--ui-text-muted)] border border-[var(--ui-border)]">
								Used by {role?.adminCount} admin{role?.adminCount === 1 ? "" : "s"}
							</span>
						)}
					</div>

					<div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
						<span className="text-[11px] font-semibold text-[var(--ui-text-muted)] whitespace-nowrap">Quick Preset:</span>
						<select
							value=""
							onChange={(e) => {
								const preset = PRESETS[e.target.value];
								if (preset) setSelected(preset.keys(catalog).filter(isGrantable));
							}}
							disabled={isSaving || locked}
							className="px-2.5 py-1 text-xs bg-[var(--ui-surface-muted)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)] cursor-pointer"
						>
							<option value="">Apply preset...</option>
							{Object.entries(PRESETS).map(([key, p]) => (
								<option key={key} value={key}>
									{p.label}
								</option>
							))}
						</select>
						<button
							type="button"
							onClick={toggleAllSections}
							className="px-2.5 py-1 text-[11px] font-semibold text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] rounded-lg cursor-pointer whitespace-nowrap"
						>
							{allCollapsed ? "Expand All" : "Collapse All"}
						</button>
					</div>
				</div>

				{readOnly && (
					<div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-700 text-[11.5px] font-medium">
						<FaExclamationTriangle className="shrink-0" />
						<span>{readOnlyReason || "You can view this role but not change it."}</span>
					</div>
				)}

				{/* Role identity */}
				<div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
					<label className="flex flex-col gap-1">
						<span className="text-[11px] font-semibold text-[var(--ui-text-muted)]">Role name *</span>
						<input
							type="text"
							value={name}
							maxLength={60}
							disabled={locked}
							onChange={(e) => setName(e.target.value)}
							placeholder="e.g. Order Manager"
							className="px-2.5 py-1.5 text-xs bg-[var(--ui-surface-muted)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)] disabled:opacity-60"
						/>
					</label>
					<label className="flex flex-col gap-1 md:col-span-2">
						<span className="text-[11px] font-semibold text-[var(--ui-text-muted)]">Description</span>
						<input
							type="text"
							value={description}
							maxLength={255}
							disabled={locked}
							onChange={(e) => setDescription(e.target.value)}
							placeholder="What this role is for"
							className="px-2.5 py-1.5 text-xs bg-[var(--ui-surface-muted)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)] disabled:opacity-60"
						/>
					</label>
				</div>
				{ungrantableSelected.length > 0 && (
					<div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-600 text-[11.5px] font-medium">
						<FaExclamationTriangle className="shrink-0" />
						<span>
							This role includes {ungrantableSelected.length} permission(s) you don't have yourself. You can remove them, but you
							can't save while they are selected.
						</span>
					</div>
				)}

				<fieldset disabled={locked} className={`flex flex-col gap-3 min-w-0 border-0 p-0 m-0 ${locked ? "opacity-60" : ""}`}>
				{/* Row 2: search, column chips, status filter, counter */}
				<div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
					<div className="flex items-center gap-2.5 flex-wrap">
						<div className="relative w-48 sm:w-56 lg:w-64 shrink-0">
							<FaSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--ui-text-muted)] text-xs pointer-events-none" />
							<input
								type="text"
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
								placeholder="Search permissions..."
								className="w-full pl-8 pr-7 py-1 text-xs bg-[var(--ui-surface-muted)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-lg focus:outline-none focus:ring-1 focus:ring-[var(--primary-color)] placeholder:text-[var(--ui-text-muted)]"
							/>
							{searchQuery && (
								<button
									type="button"
									onClick={() => setSearchQuery("")}
									className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer"
									title="Clear search"
								>
									<FaTimes size={10} />
								</button>
							)}
						</div>

						<div className="h-4 w-px bg-[var(--ui-border)] hidden sm:block shrink-0" />

						<div className="flex items-center gap-1.5 flex-nowrap shrink-0 overflow-x-auto">
							<label
								className={`${chipBase} ${
									isAllChecked
										? "bg-purple-500/15 text-purple-600 border-purple-500/60"
										: "bg-purple-500/5 text-purple-600 border-purple-500/25 hover:bg-purple-500/10"
								}`}
								title={`Toggle all ${allKeys.length} permissions across all modules`}
							>
								<IndeterminateCheckbox
									checked={isAllChecked}
									indeterminate={selected.length > 0}
									onChange={toggleAll}
									className="accent-purple-600 h-3.5 w-3.5"
								/>
								<span>All</span>
							</label>
							{CRUD_COLUMNS.map((col) => {
								const all = isColumnAll(col.action);
								return (
									<label
										key={col.action}
										className={`${chipBase} ${all ? col.activeBadgeClass : col.badgeClass}`}
										title={`Toggle ${col.label} for all modules`}
									>
										<IndeterminateCheckbox
											checked={all}
											indeterminate={isColumnSome(col.action)}
											onChange={() => toggleColumnAll(col.action)}
											className={`h-3.5 w-3.5 ${col.checkboxClass}`}
										/>
										<span>{col.label}</span>
									</label>
								);
							})}
						</div>
					</div>

					<div className="flex items-center gap-2 shrink-0 flex-wrap xl:ml-auto">
						<div className="flex items-center bg-[var(--ui-surface-muted)] p-0.5 rounded-lg border border-[var(--ui-border)] text-[11px] font-semibold">
							<button type="button" onClick={() => setFilterStatus("all")} className={filterBtn(filterStatus === "all")}>
								All ({PERMISSION_MODULES.length})
							</button>
							<button type="button" onClick={() => setFilterStatus("configured")} className={filterBtn(filterStatus === "configured")}>
								<span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
								Configured ({configuredCount})
							</button>
							<button type="button" onClick={() => setFilterStatus("unconfigured")} className={filterBtn(filterStatus === "unconfigured")}>
								<span className="w-1.5 h-1.5 rounded-full bg-gray-400 inline-block" />
								Unconfigured ({unconfiguredCount})
							</button>
						</div>

						{selected.length > 0 && (
							<button
								type="button"
								onClick={() => setSelected([])}
								className="px-2 py-0.5 rounded text-[11px] font-semibold text-rose-600 hover:bg-rose-500/10 transition-colors cursor-pointer border border-rose-500/30"
							>
								Clear All
							</button>
						)}

						<div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] text-[11px] shadow-2xs whitespace-nowrap">
							<span className="font-medium text-[var(--ui-text-muted)]">Selected:</span>
							<span className="font-bold font-mono text-[var(--primary-color)]">{selected.length}</span>
							<span className="text-[var(--ui-text-subtle)]">/</span>
							<span className="font-semibold font-mono text-[var(--ui-text-muted)]">{allKeys.length}</span>
						</div>
					</div>
				</div>

				{/* Section → module permission hierarchy */}
				<div className="flex flex-col bg-[var(--ui-surface)] rounded-xl border border-[var(--ui-border)] shadow-2xs overflow-hidden">
					{Object.keys(groupedSections).length === 0 ? (
						<div className="py-10 px-4 text-center flex flex-col items-center justify-center gap-2">
							<div className="w-9 h-9 rounded-full bg-[var(--ui-surface-muted)] flex items-center justify-center text-[var(--ui-text-muted)] text-sm">
								<FaFilter />
							</div>
							<p className="text-xs font-semibold text-[var(--ui-text)]">No modules match your current filter or search query.</p>
							<button
								type="button"
								onClick={() => {
									setSearchQuery("");
									setFilterStatus("all");
								}}
								className="text-[11px] font-semibold text-[var(--primary-color)] hover:underline cursor-pointer"
							>
								Clear filter & search
							</button>
						</div>
					) : (
						Object.entries(groupedSections).map(([section, modules]) => {
							const isCollapsed = !searchQuery.trim() && Boolean(collapsed[section]);
							return (
								<div key={section} className="border-b last:border-b-0 border-[var(--ui-border)]">
									<div
										style={{
											backgroundColor: "var(--table-header-bg, var(--primary-color))",
											color: "var(--table-header-text, var(--ui-on-accent, #ffffff))",
										}}
										onClick={() => setCollapsed((prev) => ({ ...prev, [section]: !prev[section] }))}
										className="px-3.5 py-1.5 flex items-center justify-between shadow-2xs cursor-pointer select-none transition-opacity hover:opacity-95"
										title="Click to expand/collapse this section"
									>
										<div className="flex items-center gap-2">
											{isCollapsed ? <FaChevronRight size={10} /> : <FaChevronDown size={10} />}
											<span className="text-[11px] font-bold uppercase tracking-wider">{section} Section</span>
										</div>
										<span className="text-[10px] font-semibold opacity-80">{modules.length} modules</span>
									</div>

									{!isCollapsed && (
										<div className="divide-y divide-[var(--ui-border)] bg-[var(--ui-surface)]">
											{modules.map((mod) => {
												const count = moduleCheckedCounts[mod.id];
												const rowAll = count === mod.actions.length;
												const rowSome = count > 0;
												return (
													<div
														key={mod.id}
														className={`px-3 py-1.5 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-2 ${
															rowAll
																? "bg-emerald-500/5 hover:bg-emerald-500/10"
																: rowSome
																	? "bg-blue-500/5 hover:bg-blue-500/10"
																	: "hover:bg-[var(--ui-surface-muted)]"
														}`}
													>
														{/* Left: module name, master checkbox, counter */}
														<div className="lg:w-60 xl:w-72 shrink-0 flex items-center justify-between lg:justify-start gap-2.5 min-w-0 lg:pr-3 lg:border-r border-[var(--ui-border)]">
															<label className="flex items-center gap-2 cursor-pointer select-none group min-w-0" title={mod.description}>
																<IndeterminateCheckbox
																	checked={rowAll}
																	indeterminate={rowSome}
																	onChange={() => toggleRowAll(mod)}
																	className="accent-[var(--primary-color)] h-3.5 w-3.5 shrink-0"
																/>
																<span className="font-bold text-xs text-[var(--ui-text)] group-hover:text-[var(--primary-color)] transition-colors truncate">
																	{mod.name}
																</span>
																{mod.actions.length === 1 && (
																	<span className="px-1.5 rounded text-[8.5px] font-bold border shrink-0 bg-blue-500/10 text-blue-600 border-blue-500/30">
																		View Only
																	</span>
																)}
															</label>
															<span
																className={`ml-auto px-1.5 rounded font-mono text-[9.5px] font-bold shrink-0 border ${
																	rowAll
																		? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
																		: rowSome
																			? "bg-blue-500/10 text-blue-600 border-blue-500/30"
																			: "bg-[var(--ui-surface-muted)] text-[var(--ui-text-subtle)] border-[var(--ui-border)]"
																}`}
																title={`${count} of ${mod.actions.length} permissions granted`}
															>
																{count}/{mod.actions.length}
															</span>
														</div>

														{/* Right: action cards */}
														<div className="flex-1 min-w-0 lg:pl-3">
															<div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
																{CRUD_COLUMNS.map((col) => {
																	if (!mod.actions.includes(col.action)) {
																		return (
																			<div
																				key={col.action}
																				className="hidden lg:flex items-center justify-center py-1 px-2 rounded-md border border-dashed border-[var(--ui-border)] text-[10px] text-[var(--ui-text-subtle)] select-none"
																			>
																				&mdash;
																			</div>
																		);
																	}
																	const checked = isChecked(mod.id, col.action);
																	const key = buildPermissionKey(mod.id, col.action);
																	const grantableKey = isGrantable(key);
																	return (
																		<label
																			key={col.action}
																			className={`flex items-center justify-between gap-1.5 py-1 px-2 rounded-md border select-none transition-all ${
																				!grantableKey && checked
																					? "bg-rose-500/10 border-rose-500/50 text-[var(--ui-text)] cursor-pointer"
																					: !grantableKey
																						? `${INACTIVE_CARD} opacity-50 cursor-not-allowed`
																						: checked
																							? `${col.activeCardClass} cursor-pointer`
																							: `${INACTIVE_CARD} cursor-pointer`
																			}`}
																			title={
																				grantableKey
																					? `${col.standardName} ${mod.name}`
																					: "You can't grant a permission you don't have"
																			}
																		>
																			<div className="flex items-center gap-1.5 min-w-0">
																				<input
																					type="checkbox"
																					checked={checked}
																					onChange={() => toggleSingle(mod.id, col.action)}
																					disabled={!grantableKey && !checked}
																					className={`rounded h-3.5 w-3.5 shrink-0 cursor-pointer ${col.checkboxClass}`}
																				/>
																				<span className="font-medium text-[11.5px] truncate">{col.standardName}</span>
																			</div>
																			<span
																				className={`px-1 rounded text-[8.5px] font-bold shrink-0 border ${
																					checked ? col.activeBadgeClass : col.badgeClass
																				}`}
																			>
																				{col.label}
																			</span>
																		</label>
																	);
																})}
															</div>
														</div>
													</div>
												);
											})}
										</div>
									)}
								</div>
							);
						})
					)}
				</div>

				</fieldset>

				{/* Save */}
				<div className="flex items-center justify-between pt-1">
					<button
						type="button"
						onClick={onBack}
						className="flex items-center gap-1 text-xs text-[var(--ui-text-muted)] hover:text-[var(--ui-text)] cursor-pointer"
					>
						<FaTimes size={10} />
						<span>Cancel</span>
					</button>
					<button
						type="button"
						onClick={handleSave}
						disabled={isSaving || readOnly}
						className="text-xs py-1.5 px-4 font-semibold text-white bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)] rounded-lg cursor-pointer transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
					>
						{isSaving ? "Saving..." : isEditing ? "Save Role" : "Create Role"}
					</button>
				</div>
			</div>
		</div>
	);
};

export default RoleEditor;
