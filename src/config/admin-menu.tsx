/**
 * The admin navigation, shared by the desktop sidebar and the mobile menu in the header.
 * Each page's required permission lives in config/route-access.ts, keyed by path; both
 * menus are filtered through it, so an entry here needs a matching ROUTE_ACCESS entry.
 */
import { TbListDetails, TbLayoutGrid, TbTablePlus, TbFileText } from "react-icons/tb";
import { BiCube } from "react-icons/bi";
import { RiExchangeBoxFill, RiSeoFill } from "react-icons/ri";
import { GoHome } from "react-icons/go";
import { SiPayloadcms } from "react-icons/si";
import { MdAdminPanelSettings, MdContactPage, MdStorefront, MdOutlinePalette, MdOutlineTune } from "react-icons/md";
import { FiShoppingCart, FiZap, FiShield, FiCreditCard, FiAlertTriangle, FiMail, FiTruck, FiClock, FiActivity } from "react-icons/fi";
import { FaFacebookMessenger, FaTags, FaUser } from "react-icons/fa";
import { IoShareSocialOutline } from "react-icons/io5";

export const ADMIN_MENU = [
	{
		sectionName: "Main",
		items: [
			{
				id: 1,
				name: "Dashboard",
				icon: <TbLayoutGrid />,
				path: "/",
				subItems: [
					// { id: 1, name: "Admin Dashboard", path: "/admin-dashboard" },
					// { id: 2, name: "Sales Dashboard", path: "/sales-dashboard" },
				],
			},
		],
	},
	{
		sectionName: "Inventory",
		items: [
			{
				id: 3,
				name: "Category",
				icon: <TbListDetails />,
				path: "/main-category",
				subItems: [
					{ id: 1, name: "Main Category", path: "/main-category" },
					{ id: 2, name: "First Category", path: "/first-category" },
					{ id: 3, name: "Second Category", path: "/second-category" },
				],
			},
			{
				id: 4,
				name: "Product",
				icon: <BiCube />,
				path: "/products",
				subItems: [],
			},
			{
				id: 5,
				name: "Product Review",
				icon: <BiCube />,
				path: "/product-reviews",
				subItems: [],
			},
			{
				id: 24,
				name: "Create Product",
				icon: <TbTablePlus />,
				path: "/create-product",
				subItems: [],
			},
			{
				id: 30,
				name: "Stock Adjustment",
				icon: <MdOutlineTune />,
				path: "/stock-adjustments",
				subItems: [],
			},
			{
				id: 31,
				name: "Stock Ledger",
				icon: <TbListDetails />,
				path: "/stock-movements",
				subItems: [],
			},
			{
				id: 32,
				name: "Low Stock Alerts",
				icon: <FiAlertTriangle />,
				path: "/low-stock-alerts",
				subItems: [],
			},
		],
	},
	{
		sectionName: "Order",
		items: [
			{
				id: 6,
				name: "Orders",
				icon: <FiShoppingCart />,
				path: "/orders",
				subItems: [],
			},
			{
				id: 88,
				name: "Incomplete Checkouts",
				icon: <FiClock />,
				path: "/incomplete-checkouts",
				subItems: [],
			},
			{
				id: 69,
				name: "Courier",
				icon: <FiTruck />,
				path: "/courier",
				subItems: [],
			},
			{
				id: 65,
				name: "Payments",
				icon: <FiCreditCard />,
				path: "/payments",
				subItems: [],
			},
			{
				id: 66,
				name: "Coupons",
				icon: <FaTags />,
				path: "/coupons",
				subItems: [],
			},
			{
				id: 67,
				name: "Mega Discount",
				icon: <FiZap />,
				path: "/mega-discount",
				subItems: [],
			},
		],
	},
	{
		sectionName: "Reports",
		items: [
			{
				id: 68,
				name: "Profit Report",
				icon: <TbFileText />,
				path: "/reports/profit",
				subItems: [],
			},
		],
	},
	{
		sectionName: "People",
		items: [
			{
				id: 7,
				name: "Admins",
				icon: <MdAdminPanelSettings />,
				path: "/admins",
				subItems: [],
			},
			{
				id: 8,
				name: "Roles & Permissions",
				icon: <FiShield />,
				path: "/roles",
				subItems: [],
			},
			{
				id: 9,
				name: "Users",
				icon: <FaUser />,
				path: "/users",
				subItems: [],
			},
		],
	},
	{
		sectionName: "Chat",
		items: [
			{
				id: 10,
				name: "Chat",
				icon: <FaFacebookMessenger />,
				path: "/chat",
				subItems: [],
			},
		],
	},
	{
		sectionName: "Settings",
		items: [
			{
				id: 11,
				name: "Home",
				icon: <GoHome />,
				path: "/hero-slider",
				subItems: [
					{ id: 1, name: "Hero Slider", path: "/hero-slider" },
					{ id: 2, name: "Promotions", path: "/promotion" },
					{ id: 3, name: "Page CMS", path: "/home-page-cms" },
					{ id: 4, name: "Popup Banner", path: "/popups" },
				],
			},
			{
				id: 12,
				name: "Contact",
				icon: <MdContactPage />,
				path: "/contact-message",
				subItems: [
					{ id: 1, name: "Contact Message", path: "/contact-message" },
					{ id: 2, name: "Contact Page CMS", path: "/contact-page-cms" },
				],
			},
			{
				id: 13,
				name: "Policy",
				icon: <RiExchangeBoxFill />,
				path: "/exchange-policy",
				subItems: [
					{ id: 1, name: "Exchange & Return", path: "/exchange-policy" },
					{ id: 2, name: "Privacy Policy", path: "/privacy-policy" },
					{ id: 3, name: "Terms & Conditions", path: "/terms-conditions" },
					{ id: 4, name: "Policy 1", path: "/policy-one" },
					{ id: 5, name: "Policy 2", path: "/policy-two" },
					{ id: 6, name: "Policy 3", path: "/policy-three" },
					{ id: 7, name: "Policy 4", path: "/policy-four" },
					{ id: 8, name: "Policy 5", path: "/policy-five" },
					{ id: 9, name: "Policy 6", path: "/policy-six" },
					{ id: 10, name: "Policy 7", path: "/policy-seven" },
					{ id: 11, name: "Policy 8", path: "/policy-eight" },
					{ id: 12, name: "Policy 9", path: "/policy-nine" },
					{ id: 13, name: "Policy 10", path: "/policy-ten" },
					{ id: 14, name: "Policy 11", path: "/policy-eleven" },
					{ id: 15, name: "Policy 12", path: "/policy-twelve" },
				],
			},
			{
				id: 14,
				name: "Header Footer CMS",
				icon: <SiPayloadcms />,
				path: "/header-footer-cms",
				subItems: [],
			},
			{
				id: 15,
				name: "Shop Page CMS",
				icon: <MdStorefront />,
				path: "/shop-page-cms",
				subItems: [],
			},
			{
				id: 16,
				name: "Social Links",
				icon: <IoShareSocialOutline />,
				path: "/social-link",
				subItems: [],
			},
			{
				id: 99,
				name: "Risk & Blacklist",
				icon: <FiShield />,
				path: "/blacklist",
				subItems: [],
			},
			{
				id: 17,
				name: "FAQ",
				icon: <RiExchangeBoxFill />,
				path: "/faq",
				subItems: [],
			},
			{
				id: 100,
				name: "Appearance",
				icon: <MdOutlinePalette />,
				path: "/appearance",
				subItems: [],
			},
			{
				id: 101,
				name: "Frontend Appearance",
				icon: <MdStorefront />,
				path: "/frontend-appearance",
				subItems: [],
			},
			{
				id: 102,
				name: "Email Settings",
				icon: <FiMail />,
				path: "/email-setting",
				subItems: [],
			},
			{
				id: 103,
				name: "Audit Logs",
				icon: <FiActivity />,
				path: "/audit-logs",
				subItems: [],
			},
		],
	},
	{
		sectionName: "SEO",
		items: [
			{
				id: 18,
				name: "Page Meta",
				icon: <RiSeoFill />,
				path: "/page-meta",
				subItems: [],
			},
			{
				id: 19,
				name: "Product Meta",
				icon: <FaTags />,
				path: "/product-meta",
				subItems: [],
			},
		],
	},
];
