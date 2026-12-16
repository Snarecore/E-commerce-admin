import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAtomValue } from "jotai";
import { userAtom } from "../store/user-store";
import {
	PERMISSION_QUERY_KEYS,
	fetchMyAccess,
	fetchPermissionCatalog,
	type MyAccess,
} from "../utils/permission-utils";

export interface AccessApi {
	/** False until the signed-in admin's access has loaded. Gate rendering on it to avoid a flash of hidden UI. */
	loaded: boolean;
	/** True when the access request failed (network/server); UI then fails closed. */
	failed: boolean;
	/** Super admins have every permission. */
	superAdmin: boolean;
	/** The role that grants this admin's access, if any. */
	role: MyAccess["role"];
	/** True when the admin holds ANY of the given keys (or is a super admin). An empty list is always allowed. */
	can: (keys: string | readonly string[]) => boolean;
	refetch: () => void;
}

/**
 * The signed-in admin's own access, from GET /admin-permissions/me.
 *
 * Refetched on window focus and every minute, so a revoke made by another admin takes effect
 * in the panel without a re-login. The backend enforces every request regardless; this only
 * decides what the panel shows.
 */
export const useAccess = (): AccessApi => {
	const user = useAtomValue(userAtom);
	const query = useQuery<MyAccess>({
		queryKey: [...PERMISSION_QUERY_KEYS.me, user?.id],
		queryFn: fetchMyAccess,
		enabled: Boolean(user?.id),
		staleTime: 30_000,
		refetchInterval: 60_000,
		refetchOnWindowFocus: true,
		retry: 1,
	});

	const granted = useMemo(() => new Set(query.data?.permissions ?? []), [query.data]);
	const superAdmin = Boolean(query.data?.superAdmin);

	const can = useCallback(
		(keys: string | readonly string[]) => {
			const list = typeof keys === "string" ? [keys] : keys;
			if (list.length === 0) return true;
			if (superAdmin) return true;
			return list.some((k) => granted.has(k));
		},
		[granted, superAdmin],
	);

	return {
		loaded: query.isSuccess || query.isError,
		failed: query.isError && !query.data,
		superAdmin,
		role: query.data?.role ?? null,
		can,
		refetch: () => void query.refetch(),
	};
};

/** The permission matrix from GET /admin-permissions/catalog. Static per deploy, so cached for long. */
export const usePermissionCatalog = () =>
	useQuery({
		queryKey: PERMISSION_QUERY_KEYS.catalog,
		queryFn: fetchPermissionCatalog,
		staleTime: 60 * 60 * 1000,
	});
