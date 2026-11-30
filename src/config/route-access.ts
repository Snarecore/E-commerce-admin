import { matchPath } from "react-router-dom";

/**
 * Which permission a page needs. The admin needs ANY one of the listed keys.
 *
 * Keys mirror the backend catalog (src/common/permissions/permission-catalog.ts) and the
 * permission each page's API calls are checked against, so a page is shown exactly when its
 * data would load. An empty list means any signed-in admin may open the page.
 *
 * A route missing from this map is refused for restricted admins (deny by default, like the
 * backend guard), so adding a page without an entry here fails safe.
 */
export const ROUTE_ACCESS: ReadonlyArray<{ path: string; any: readonly string[] }> = [
	// Main
	{ path: "/", any: ["dashboard:read"] },
	{ path: "/sales-dashboard", any: ["dashboard:read"] },

	// Inventory
	{ path: "/main-category", any: ["category:read"] },
	{ path: "/first-category", any: ["category:read"] },
	{ path: "/second-category", any: ["category:read"] },
	{ path: "/products", any: ["product:read"] },
	{ path: "/product-details/:id", any: ["product:read"] },
	{ path: "/create-product", any: ["product:create"] },
	{ path: "/edit-product", any: ["product:update"] },
	{ path: "/product-reviews", any: ["product_review:read"] },
	{ path: "/review", any: ["product_review:read"] },
	{ path: "/stock-adjustments", any: ["stock_adjustment:read"] },
	{ path: "/stock-movements", any: ["stock_ledger:read"] },
	{ path: "/low-stock-alerts", any: ["low_stock:read"] },

	// Order
	{ path: "/orders", any: ["orders:read"] },
	{ path: "/order-detail/:id", any: ["orders:read"] },
	{ path: "/invoice/:id", any: ["orders:read"] },
	{ path: "/incomplete-checkouts", any: ["incomplete_checkout:read"] },
	{ path: "/sales/incomplete-checkouts", any: ["incomplete_checkout:read"] },
	{ path: "/courier", any: ["courier:read"] },
	{ path: "/payments", any: ["payments:read"] },
	{ path: "/coupons", any: ["coupons:read"] },
	{ path: "/mega-discount", any: ["mega_discount:read", "mega_discount:update"] },

	// Reports
	{ path: "/reports/profit", any: ["profit_report:read"] },

	// People
	{ path: "/admins", any: ["admins:read"] },
	{ path: "/roles", any: ["role_management:read"] },
	{ path: "/users", any: ["users:read"] },

	// Chat
	{ path: "/chat", any: ["chat:read"] },

	// Settings — CMS pages read public endpoints, so the write permission is what matters
	{ path: "/hero-slider", any: ["home_cms:read", "home_cms:update"] },
	{ path: "/promotion", any: ["home_cms:read", "home_cms:update"] },
	{ path: "/home-page-cms", any: ["home_cms:read", "home_cms:update"] },
	{ path: "/popups", any: ["home_cms:read", "home_cms:update"] },
	{ path: "/contact-message", any: ["contact:read"] },
	{ path: "/contact-page-cms", any: ["contact:update"] },
	{ path: "/exchange-policy", any: ["policy:update"] },
	{ path: "/privacy-policy", any: ["policy:update"] },
	{ path: "/terms-conditions", any: ["policy:update"] },
	...[
		"one", "two", "three", "four", "five", "six",
		"seven", "eight", "nine", "ten", "eleven", "twelve",
	].map((n) => ({ path: `/policy-${n}`, any: ["policy:update"] as const })),
	{ path: "/header-footer-cms", any: ["header_footer_cms:update"] },
	{ path: "/shop-page-cms", any: ["shop_page_cms:read", "shop_page_cms:update"] },
	{ path: "/social-link", any: ["social_links:read"] },
	{ path: "/blacklist", any: ["blacklist:read"] },
	{ path: "/faq", any: ["faq:read"] },
	{ path: "/faqs", any: ["faq:read"] },
	// Admin panel theme is a per-browser preference, not store data
	{ path: "/appearance", any: [] },
	{ path: "/settings/appearance", any: [] },
	{ path: "/frontend-appearance", any: ["appearance:update"] },
	{ path: "/settings/frontend-appearance", any: ["appearance:update"] },
	{ path: "/email-setting", any: ["email_settings:read"] },
	{ path: "/settings/email-setting", any: ["email_settings:read"] },
	{ path: "/audit-logs", any: ["audit_logs:read"] },

	// SEO
	{ path: "/page-meta", any: ["page_meta:read"] },
	{ path: "/product-meta", any: ["product_meta:read"] },
];

/** The keys a pathname needs, or null when no route entry matches (refused for restricted admins). */
export const requiredKeysForPath = (pathname: string): readonly string[] | null => {
	for (const entry of ROUTE_ACCESS) {
		if (matchPath({ path: entry.path, end: true }, pathname)) return entry.any;
	}
	return null;
};

export const canAccessPath = (pathname: string, can: (keys: readonly string[]) => boolean, superAdmin: boolean): boolean => {
	if (superAdmin) return true;
	const keys = requiredKeysForPath(pathname);
	return keys !== null && can(keys);
};

/* ------------------------------------------------------------------ */
/* Navigation filtering (sidebar + mobile menu share this)             */
/* ------------------------------------------------------------------ */

interface NavSubItem {
	path: string;
}

interface NavItem<S extends NavSubItem> {
	path: string;
	subItems: S[];
}

interface NavSection<I> {
	sectionName: string;
	items: I[];
}

/**
 * Drops menu entries the admin cannot open. A parent with sub-items keeps only the allowed
 * ones and points at the first of them; a parent or section left empty is removed.
 */
export const filterNavigation = <S extends NavSubItem, I extends NavItem<S>>(
	menu: NavSection<I>[],
	isAllowed: (path: string) => boolean,
): NavSection<I>[] =>
	menu
		.map((section) => ({
			...section,
			items: section.items.flatMap((item) => {
				if (item.subItems.length === 0) return isAllowed(item.path) ? [item] : [];
				const subItems = item.subItems.filter((sub) => isAllowed(sub.path));
				if (subItems.length === 0) return [];
				const path = subItems.some((s) => s.path === item.path) ? item.path : subItems[0].path;
				return [{ ...item, path, subItems }];
			}),
		}))
		.filter((section) => section.items.length > 0);

/** The first page this admin may open, used as a landing page when the dashboard is not allowed. */
export const firstAllowedPath = (isAllowed: (path: string) => boolean): string | null => {
	const entry = ROUTE_ACCESS.find((r) => !r.path.includes(":") && r.any.length > 0 && isAllowed(r.path));
	return entry?.path ?? null;
};
