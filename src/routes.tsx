import { lazy, Suspense } from "react";
import { Routes, Route, Outlet, Navigate } from "react-router-dom";
import { Role } from "./enum/role.enum";
import RoleProtectedRoute from "./providers/RoleProtectedRoute";
import PermissionGate from "./providers/PermissionGate";
import MainLayout from "./layout/MainLayout";
import { POLICY_PAGES } from "./pages/settings/policy/policy-pages";

// Auth pages — small, load eagerly
import Signup from "./pages/authentications/signup";
import Login from "./pages/authentications/login";
import ForgotPassword from "./pages/authentications/forgot-password";

// All other pages — lazy loaded for code splitting
//@ts-ignore
const SalesDashboard    = lazy(() => import("./pages/dashboard/sales-dashboard"));
const Products          = lazy(() => import("./pages/inventory/products"));
const CreateProduct     = lazy(() => import("./pages/createProduct"));
const Dashboard         = lazy(() => import("./pages/dashboard/admin-dashboard"));
const HeroSlider        = lazy(() => import("./pages/settings/home/hero-slider"));
const Promotions        = lazy(() => import("./pages/settings/home/promotions"));
const PopupPage         = lazy(() => import("./pages/settings/home/popup"));
const MainCategory      = lazy(() => import("./pages/inventory/category/main-category"));
const FirstCategory     = lazy(() => import("./pages/inventory/category/first-category"));
const SecondCategory    = lazy(() => import("./pages/inventory/category/second-category"));
const HeaderFooterCMS   = lazy(() => import("./pages/settings/header-footer-cms"));
const Review            = lazy(() => import("./pages/inventory/reviews"));
const ProductDetails    = lazy(() => import("./pages/inventory/products/components/ProductDetails"));
const ContactMessage    = lazy(() => import("./pages/settings/contact-us/contact-message"));
const ContactPageCMS    = lazy(() => import("./pages/settings/contact-us/contact-page-cms"));
const HomePageCMS       = lazy(() => import("./pages/settings/home/page-cms"));
const Orders            = lazy(() => import("./pages/orders"));
const OrderDetail       = lazy(() => import("./pages/orders/components/OrderDetail"));
const IncompleteCheckouts = lazy(() => import("./pages/sales/incomplete-checkouts"));
const PaymentsPage      = lazy(() => import("./pages/payments"));
const CourierPage       = lazy(() => import("./pages/courier"));
const Admins            = lazy(() => import("./pages/people/admin"));
const Users             = lazy(() => import("./pages/people/user"));
const RolesPermissions  = lazy(() => import("./pages/people/roles"));
const InvoiceView       = lazy(() => import("./pages/invoice"));
const SocialLinks       = lazy(() => import("./pages/settings/social-links"));
const ShopPageCMS       = lazy(() => import("./pages/settings/shop-page-cms"));
const Chat              = lazy(() => import("./pages/chat"));
const ProductMeta       = lazy(() => import("./pages/seo/product-meta"));
const PageMeta          = lazy(() => import("./pages/seo/page-meta"));
const PolicyPage        = lazy(() => import("./pages/settings/policy/PolicyPage"));
const Faq               = lazy(() => import("./pages/settings/faq"));
const ProductReview     = lazy(() => import("./pages/inventory/product-reviews"));
const CouponsPage       = lazy(() => import("./pages/coupons"));
const MegaDiscountPage  = lazy(() => import("./pages/settings/mega-discount"));
const AuditLogs         = lazy(() => import("./pages/audit-logs"));
const StockAdjustments  = lazy(() => import("./pages/inventory/stock-adjustment"));
const StockMovements    = lazy(() => import("./pages/inventory/stock-movements"));
const LowStockAlerts    = lazy(() => import("./pages/inventory/low-stock"));
const ProfitReportPage  = lazy(() => import("./pages/reports/profit"));
const BlacklistPage     = lazy(() => import("./pages/settings/blacklist/BlacklistPage"));
const AppearanceSettings = lazy(() => import("./pages/settings/appearance"));
const FrontendAppearance = lazy(() => import("./pages/settings/frontend-appearance"));
const EmailSettingPage   = lazy(() => import("./pages/settings/email-setting"));

const PageLoader = () => (
	<div className="flex items-center justify-center min-h-screen">
		<div className="animate-spin rounded-full h-10 w-10 border-b-2 border-gray-900" />
	</div>
);

const AppRoutes = () => {
	return (
		<Suspense fallback={<PageLoader />}>
			<Routes>
				<Route path="/signup" element={<Signup />} />
				<Route path="/login" element={<Login />} />
				<Route path="/forgot-password" element={<ForgotPassword />} />

				{/* Auth is checked once, before MainLayout mounts, so the header/sidebar never call the API for a guest.
				    PermissionGate then checks each page against the admin's permissions (see config/route-access.ts). */}
				<Route
					element={
						<RoleProtectedRoute allowedRoles={[Role.ADMIN]}>
							<MainLayout>
								<PermissionGate>
									<Outlet />
								</PermissionGate>
							</MainLayout>
						</RoleProtectedRoute>
					}
				>
					<Route
						path="/"
						element={<Dashboard />}
					/>
					<Route path="/sales-dashboard"
						element={<SalesDashboard />} />
					<Route path="/products"
						element={<Products />} />
					<Route path="/product-reviews"
						element={<ProductReview />} />
					<Route path="/product-details/:id"
						element={<ProductDetails />} />

					<Route path="/create-product"
						element={<CreateProduct />} />
					<Route path="/stock-adjustments"
						element={<StockAdjustments />} />
					<Route path="/stock-movements"
						element={<StockMovements />} />
					<Route path="/low-stock-alerts"
						element={<LowStockAlerts />} />
					<Route path="/edit-product"
						element={<CreateProduct />} />
					<Route
						path="/main-category"
						element={<MainCategory />}
					/>
					<Route
						path="/first-category"
						element={<FirstCategory />}
					/>
					<Route
						path="/second-category"
						element={<SecondCategory />}
					/>
					<Route
						path="/hero-slider"
						element={<HeroSlider />}
					/>
					<Route
						path="/promotion"
						element={<Promotions />}
					/>
					<Route
						path="/popups"
						element={<PopupPage />}
					/>
					<Route
						path="/home-page-cms"
						element={<HomePageCMS />}
					/>
					<Route path="/header-footer-cms"
						element={<HeaderFooterCMS />} />
					<Route path="/review"
						element={<Review />} />
					<Route path="/contact-message"
						element={<ContactMessage />} />
					<Route path="/contact-page-cms"
						element={<ContactPageCMS />} />
					<Route path="/orders"
						element={<Orders />} />
					<Route path="/incomplete-checkouts"
						element={<IncompleteCheckouts />} />
					<Route path="/sales/incomplete-checkouts"
						element={<IncompleteCheckouts />} />
					<Route path="/courier"
						element={<CourierPage />} />
					<Route path="/payments"
						element={<PaymentsPage />} />
					<Route path="/coupons"
						element={<CouponsPage />} />
					<Route path="/mega-discount"
						element={<MegaDiscountPage />} />
					<Route path="/order-detail/:id"
						element={<OrderDetail />} />
					<Route path="/admins"
						element={<Admins />} />
					<Route path="/roles"
						element={<RolesPermissions />} />
					<Route path="/users"
						element={<Users />} />
					<Route path="/invoice/:id"
						element={<InvoiceView />} />
					<Route path="shop-page-cms"
						element={<ShopPageCMS />} />
					<Route path="social-link"
						element={<SocialLinks />} />
					<Route path="/chat"
						element={<Chat />} />
					<Route path="/page-meta"
						element={<PageMeta />} />
					<Route path="/product-meta"
						element={<ProductMeta />} />
					<Route path="/audit-logs"
						element={<AuditLogs />} />
					<Route path="/reports/profit"
						element={<ProfitReportPage />} />
					<Route path="/blacklist"
						element={<BlacklistPage />} />

					{POLICY_PAGES.map((policy) => (
						<Route key={policy.path} path={policy.path} element={<PolicyPage policy={policy} />} />
					))}
					<Route path="/faq"
						element={<Faq />} />
					<Route path="/faqs"
						element={<Faq />} />
					<Route path="/appearance"
						element={<AppearanceSettings />} />
					<Route path="/settings/appearance"
						element={<AppearanceSettings />} />
					<Route path="/frontend-appearance"
						element={<FrontendAppearance />} />
					<Route path="/settings/frontend-appearance"
						element={<FrontendAppearance />} />
					<Route path="/email-setting"
						element={<EmailSettingPage />} />
					<Route path="/settings/email-setting"
						element={<EmailSettingPage />} />
				</Route>
				<Route path="*" element={<Navigate to="/" replace />} />
			</Routes>
		</Suspense>
	);
};

export default AppRoutes;