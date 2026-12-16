import { FaUserFriends } from "react-icons/fa";
import { BiCategory } from "react-icons/bi";
import OverViewCard from "../../../components/cards/OverViewCard";
import OrderListTable from "../../../components/tables/OrderLists";
import ProductListTable from "../../../components/tables/ProductLists";
import { IoCubeOutline } from "react-icons/io5";
import { FiShoppingCart } from "react-icons/fi";
import { LuCalendarDays, LuChartNoAxesCombined, LuShoppingBag, LuWallet } from "react-icons/lu";
import { useAPI } from "../../../hooks/useApi";
import apiConfig from "../../../config/api.json";
import { useEffect, useMemo, useState } from "react";
import DashboardSkeleton from "../../../components/skeleton/AdminDashboard";
import SalesPurchaseChart from "../../../components/charts/BarChart";
import DoughnutChart from "../../../components/charts/DoughnutChart";
import MonthlyReportsLine from "../../../components/charts/LineChart";
import NewAgentsBar from "../../../components/charts/HorizontalChart";

interface DashboardData {
	totalProducts: number;
	totalOrders: number;
	totalCustomers: number;
	totalCategories?: number;
	todaySales?: number;
	todayOrders?: number;
	monthlySales?: number;
	totalSales?: number;
	topCategories?: Array<{ category: string; sales: number }>;
	monthlySalesCommissionData?: Array<{ month: string; totalSales: string | number; totalCommission: string | number }>;
	customerMonthlyReports?: number[];
	newVendorMonthlyReports?: number[];
	recentProducts: any;
	recentOrders: any;
}

// Constants outside component — defined once, never recreated on re-render
const PRODUCT_LIST_HEADERS = [
	"Name",
	"Main Category",
	"Price",
	"Created At",
	"Action"
];

const ORDER_LIST_HEADERS = [
	"Order ID",
	"Customer",
	"Amount",
	"Status",
	"Created At",
	"Action"
];



const formatBdt = (amount?: number) =>
	`৳${Number(amount || 0).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

const Dashboard = () => {
	const { fetchData } = useAPI();
	const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
	const [isLoading, setIsLoading] = useState(true);

	const fetchDashboardData = async () => {
		try {
			setIsLoading(true);
			const response = await fetchData({
				apiUrl: `${apiConfig.dashboard.adminDashboardUrl}`
			});
			if (response) {
				setDashboardData(response);
			}
		} finally {
			setIsLoading(false);
		}
	};

	useEffect(() => {
		fetchDashboardData();
	}, []);

	// Authoritative monthly sales and commissions directly from backend SQL analytics
	const monthlySalesCommissionData = useMemo(() => {
		return dashboardData?.monthlySalesCommissionData || [];
	}, [dashboardData?.monthlySalesCommissionData]);

	if (isLoading) return <DashboardSkeleton />;

	return (
		<div>
			<div className="flex flex-col gap-3 sm:gap-3.5 xl:gap-4">
				<div className="grid auto-rows-fr grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 xl:gap-4 w-full">
					{/* Sales Overview Cards */}
					<OverViewCard
						tone="primary"
						variant="sales"
						title={formatBdt(dashboardData?.todaySales)}
						subTitle="Today's Sales"
					>
						<LuWallet />
					</OverViewCard>
					<OverViewCard
						tone="cyan"
						variant="sales"
						title={dashboardData?.todayOrders?.toString() || "0"}
						subTitle="Today's Orders"
					>
						<LuShoppingBag />
					</OverViewCard>
					<OverViewCard
						tone="navy"
						variant="sales"
						title={formatBdt(dashboardData?.monthlySales)}
						subTitle="This Month's Sales"
					>
						<LuCalendarDays />
					</OverViewCard>
					<OverViewCard
						tone="green"
						variant="sales"
						title={formatBdt(dashboardData?.totalSales)}
						subTitle="Total Sales"
					>
						<LuChartNoAxesCombined />
					</OverViewCard>

					{/* Store Overview Cards */}
					<OverViewCard
						tone="primary"
						title={dashboardData?.totalProducts?.toString() || "0"}
						subTitle="Total Products"
					>
						<IoCubeOutline />
					</OverViewCard>
					<OverViewCard
						tone="cyan"
						title={dashboardData?.totalOrders?.toString() || "0"}
						subTitle="Total Orders"
					>
						<FiShoppingCart />
					</OverViewCard>
					<OverViewCard
						tone="navy"
						title={dashboardData?.totalCategories?.toString() || "0"}
						subTitle="Total Categories"
					>
						<BiCategory />
					</OverViewCard>
					<OverViewCard
						tone="green"
						title={dashboardData?.totalCustomers?.toString() || "0"}
						subTitle="Total Customer"
					>
						<FaUserFriends />
					</OverViewCard>
				</div>

				{/* Charts Grid 1: Sales vs Commissions (Bar) & Top Categories (Doughnut) */}
				<div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5 2xl:gap-5">
					<div className="lg:col-span-7 2xl:col-span-8">
						<SalesPurchaseChart
							monthlySalesCommissionData={monthlySalesCommissionData}
						/>
					</div>
					<div className="lg:col-span-5 2xl:col-span-4">
						<DoughnutChart
							totalProducts={dashboardData?.totalProducts || 0}
							totalCategories={dashboardData?.totalCategories || 0}
							topCategories={dashboardData?.topCategories}
						/>
					</div>
				</div>

				{/* Charts Grid 2: Customer Reports Line & New Added Vendors Horizontal Bar */}
				<div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5 2xl:gap-5">
					<div className="lg:col-span-7 2xl:col-span-8">
						<MonthlyReportsLine
							title="Customer Reports by Month"
							values={dashboardData?.customerMonthlyReports}
						/>
					</div>
					<div className="lg:col-span-5 2xl:col-span-4">
						<NewAgentsBar
							title="New Registered Customers"
							dataValues={dashboardData?.newVendorMonthlyReports}
						/>
					</div>
				</div>

				{/* Recent Products Table */}
				<ProductListTable
					title="Recent Products"
					headers={PRODUCT_LIST_HEADERS}
					data={Array.isArray(dashboardData?.recentProducts?.data) ? dashboardData.recentProducts.data : (Array.isArray(dashboardData?.recentProducts) ? dashboardData.recentProducts : [])}
				/>

				{/* Recent Orders Table */}
				<OrderListTable
					title="Recent Orders"
					headers={ORDER_LIST_HEADERS}
					data={Array.isArray(dashboardData?.recentOrders?.data) ? dashboardData.recentOrders.data : (Array.isArray(dashboardData?.recentOrders) ? dashboardData.recentOrders : [])}
				/>
			</div>
		</div>
	);
};

export default Dashboard;
