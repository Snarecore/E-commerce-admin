import { FaChartLine, FaCoins, FaUserFriends } from "react-icons/fa";
import { BiCategory } from "react-icons/bi";
import OverViewCard from "../../../components/cards/OverViewCard";
import OrderListTable from "../../../components/tables/OrderLists";
import ProductListTable from "../../../components/tables/ProductLists";
import { IoCubeOutline } from "react-icons/io5";
import { FiShoppingBag, FiShoppingCart } from "react-icons/fi";
import { MdDateRange } from "react-icons/md";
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
				{/* Sales Overview Cards */}
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 xl:gap-4 w-full">
					{[
						{
							label: "Today's Sale",
							value: formatBdt(dashboardData?.todaySales),
							hint: "Today's revenue",
							icon: <FaCoins />,
							iconStyle: "bg-emerald-50 text-emerald-600 ring-1 ring-emerald-100",
							accent: "bg-emerald-500",
						},
						{
							label: "Today's Orders",
							value: dashboardData?.todayOrders?.toString() || "0",
							hint: "Placed today",
							icon: <FiShoppingBag />,
							iconStyle: "bg-sky-50 text-sky-600 ring-1 ring-sky-100",
							accent: "bg-sky-500",
						},
						{
							label: "This Month's Sale",
							value: formatBdt(dashboardData?.monthlySales),
							hint: "Current month revenue",
							icon: <MdDateRange />,
							iconStyle: "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100",
							accent: "bg-indigo-500",
						},
						{
							label: "Total Sale",
							value: formatBdt(dashboardData?.totalSales),
							hint: "All-time valid orders",
							icon: <FaChartLine />,
							iconStyle: "bg-amber-50 text-amber-600 ring-1 ring-amber-100",
							accent: "bg-amber-500",
						},
					].map((card) => (
						<div
							key={card.label}
							className="relative overflow-hidden bg-white rounded-xl border border-gray-200/80 px-4 py-4 sm:px-5 sm:py-4.5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-300"
						>
							<span className={`absolute left-0 top-3 bottom-3 w-1 rounded-r-full ${card.accent}`} />
							<div className="flex items-center justify-between gap-3 pl-2">
								<div className="min-w-0">
									<p className="text-xs font-medium text-gray-500 truncate">{card.label}</p>
									<p className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-gray-900 truncate">
										{card.value}
									</p>
									<p className="mt-0.5 text-[11px] text-gray-400 truncate">{card.hint}</p>
								</div>
								<div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 ${card.iconStyle}`}>
									{card.icon}
								</div>
							</div>
						</div>
					))}
				</div>

				{/* Store Overview Cards */}
				<div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 xl:gap-4 w-full transition-all ease-in duration-300">
					<OverViewCard
						bgColor="bg-[var(--primary-color)]"
						title={dashboardData?.totalProducts?.toString() || "0"}
						subTitle="Total Products"
					>
						<IoCubeOutline />
					</OverViewCard>
					<OverViewCard
						bgColor="bg-[#00cfe8]"
						title={dashboardData?.totalOrders?.toString() || "0"}
						subTitle="Total Orders"
					>
						<FiShoppingCart />
					</OverViewCard>
					<OverViewCard
						bgColor="bg-[#1b2850]"
						title={dashboardData?.totalCategories?.toString() || "0"}
						subTitle="Total Categories"
					>
						<BiCategory />
					</OverViewCard>
					<OverViewCard
						bgColor="bg-[#28c76f]"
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
