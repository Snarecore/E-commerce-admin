import { Link, Navigate, useLocation } from "react-router-dom";
import { useAtomValue } from "jotai";
import { FiLock, FiRefreshCw } from "react-icons/fi";
import { userAtom } from "../store/user-store";
import { useAccess } from "../hooks/usePermissions";
import { canAccessPath, firstAllowedPath } from "../config/route-access";

const Centered = ({ children }: { children: React.ReactNode }) => (
	<div className="flex flex-col items-center justify-center text-center gap-3 py-24 px-4">{children}</div>
);

/**
 * Route-level permission check for every page inside the admin layout. Sits under
 * RoleProtectedRoute (which handles "signed in as admin") and decides "may this admin open
 * this page", from GET /admin-permissions/me and the ROUTE_ACCESS map.
 */
const PermissionGate = ({ children }: { children: React.ReactElement }) => {
	const user = useAtomValue(userAtom);
	const { pathname } = useLocation();
	const { loaded, failed, superAdmin, can, refetch } = useAccess();

	// Not signed in: RoleProtectedRoute redirects to /login
	if (!user) return children;

	if (!loaded) {
		return (
			<Centered>
				<div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary-color)]" />
			</Centered>
		);
	}

	if (failed) {
		return (
			<Centered>
				<p className="text-sm font-semibold text-[var(--ui-text)]">Could not load your access permissions.</p>
				<button
					type="button"
					onClick={refetch}
					className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)] cursor-pointer"
				>
					<FiRefreshCw size={12} /> Retry
				</button>
			</Centered>
		);
	}

	const isAllowed = (path: string) => canAccessPath(path, can, superAdmin);
	if (isAllowed(pathname)) return children;

	const landing = firstAllowedPath(isAllowed);
	// The dashboard is the default landing page; send admins without it to a page they can use
	if (pathname === "/" && landing) return <Navigate to={landing} replace />;

	return (
		<Centered>
			<div className="w-12 h-12 rounded-full bg-[var(--ui-surface-muted)] flex items-center justify-center text-[var(--ui-text-muted)]">
				<FiLock size={20} />
			</div>
			<h2 className="text-base font-bold text-[var(--ui-text)]">You don't have access to this page</h2>
			<p className="text-xs text-[var(--ui-text-muted)] max-w-sm">
				Ask an admin with Roles &amp; Permissions access to grant it to you.
			</p>
			{landing && (
				<Link to={landing} className="text-xs font-semibold text-[var(--primary-color)] hover:underline">
					Go to a page you can access
				</Link>
			)}
		</Centered>
	);
};

export default PermissionGate;
