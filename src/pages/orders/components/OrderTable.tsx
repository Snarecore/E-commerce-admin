import { useEffect, useMemo, useState } from "react";
import { FiEye, FiMessageSquare, FiShield, FiPackage, FiXCircle, FiArchive, FiRotateCcw } from "react-icons/fi";
import toast from "react-hot-toast";
import { useAPI } from "../../../hooks/useApi";
import apiConfig from "../../../config/api.json";
import TableSkeleton from "../../../components/skeleton/TableSkeleton";
import EmptyState from "../../../components/empty-state/EmptyState";
import OrderLifecycleModal from "./OrderLifecycleModal";
import { OrderLifecycleAction, canArchiveOrder, canCancelOrder, isArchived } from "../utils/order-lifecycle";
import Pagination from "../../../components/pagination";
import { useNavigate } from "react-router-dom";
import { formatPrettyDateWithTime } from "../../../utils/date-utils";
import { getDisplayCustomerName, getDisplayCustomerContact, getDisplayCustomerPhone } from "../../../utils/order-utils";
import { saveBlacklistItem } from "../../../utils/blacklist-storage";
import { getErrorMessage } from "../../../services/api-service";
import { IBlacklistItem } from "../../settings/blacklist/BlacklistPage";
import DateRangePicker from "../../../components/cards/welcomeCard/DateRangePicker";
import DropdownFilter from "../../../components/table-components/DropdownFilter";
import Search from "../../../components/table-components/Search";

interface OrderUser {
    id: string;
    name: string;
    email: string;
    phone?: string;
}

interface OrderSummaryItem {
    id?: string;
    productId?: string;
    productName?: string;
    productImage?: string;
    quantity?: number;
    price?: number;
    product?: {
        featuredImage?: string;
        name?: string;
    };
}

interface OrdersDataProps {
    id: string;
    orderId: string;
    totalAmount: string;
    totalCommission: string;
    status: string;
    paymentStatus: string;
    createdAt?: string;
    user?: OrderUser;
    orderSummaries?: OrderSummaryItem[];
    items?: any[];
    archivedAt?: string | null;
}

interface OrderTableProps {
    dataList: OrdersDataProps[];
    fetchOrderList: () => void;
    pageCount: number;
    currentPageNumber: number;
    setCurrentPageNumber: React.Dispatch<React.SetStateAction<number>>;
    handlePagination: (paginationData: { selected: number }) => void;
    isLoading: boolean;
    isFetching?: boolean;
    activeTab?: string;
    searchQuery?: string;
    setSearchQuery?: (query: string) => void;
    selectedFilters: {
        userId: { label: string; value: string } | null;
        status: { label: string; value: string } | null;
        paymentStatus: { label: string; value: string } | null;
        startDate: { label: Date; value: Date } | null;
        endDate: { label: Date; value: Date } | null;
    };
    setSelectedFilters: React.Dispatch<React.SetStateAction<{
        userId: { label: string; value: string } | null;
        status: { label: string; value: string } | null;
        paymentStatus: { label: string; value: string } | null;
        startDate: { label: Date; value: Date } | null;
        endDate: { label: Date; value: Date } | null;
    }>>;
}

const getFirstProductImage = (order: any): string | null => {
    if (order.orderSummaries && order.orderSummaries.length > 0) {
        for (const item of order.orderSummaries) {
            if (item.productImage) return item.productImage;
            if (item.product?.featuredImage) return item.product.featuredImage;
        }
    }
    if (order.items && order.items.length > 0) {
        for (const item of order.items) {
            if (item.productImage) return item.productImage;
            if (item.product?.featuredImage) return item.product.featuredImage;
            if (item.featuredImage) return item.featuredImage;
            if (item.image) return item.image;
        }
    }
    return order.productImage || order.featuredImage || null;
};

const getProductItemCount = (order: any): number => {
    const list = order.orderSummaries || order.items || [];
    return list.length;
};

const getStatusBadgeClass = (status: string) => {
    switch (status) {
        case "Completed": return "bg-green-100 text-green-800";
        case "Failed": return "bg-red-100 text-red-800";
        case "Pending": return "bg-yellow-100 text-yellow-800";
        case "Processing": return "bg-blue-100 text-blue-800";
        case "Shipped": return "bg-purple-100 text-purple-800";
        case "Delivered": return "bg-teal-100 text-teal-800";
        default: return "bg-gray-100 text-gray-700";
    }
};

const OrderTable = ({
    dataList,
    pageCount,
    currentPageNumber,
    fetchOrderList,
    setCurrentPageNumber,
    handlePagination,
    isLoading,
    isFetching: _isFetching,
    selectedFilters,
    setSelectedFilters,
    searchQuery,
    setSearchQuery,
}: OrderTableProps) => {
    const navigate = useNavigate();
    const { fetchData } = useAPI();

    const tableHeaders = [
        { key: "image", label: "Item" },
        { key: "sl", label: "Sl" },
        { key: "orderId", label: "Order ID" },
        { key: "customer", label: "Customer" },
        { key: "phone", label: "Phone" },
        { key: "totalAmount", label: "Amount" },
        { key: "paymentMethod", label: "Method" },
        { key: "paymentStatus", label: "Payment" },
        { key: "status", label: "Status" },
        { key: "createdAt", label: "Date" },
        { key: "action", label: "Action" },
    ];

    // Orders are never deleted: open orders are cancelled (stock + coupon released), finished ones archived.
    const [lifecycle, setLifecycle] = useState<{ action: OrderLifecycleAction; order: OrdersDataProps } | null>(null);

    // Block Customer Modal State
    const [isBlockModalOpen, setIsBlockModalOpen] = useState(false);
    const [selectedBlockOrder, setSelectedBlockOrder] = useState<any>(null);
    const [blockSeverity, setBlockSeverity] = useState<"HARD_BLOCK" | "SUSPICIOUS_FLAG">("HARD_BLOCK");
    const [blockReason, setBlockReason] = useState("FRAUD_HISTORY");
    const [blockNote, setBlockNote] = useState("");

    const handleOpenBlockModal = (order: any) => {
        setSelectedBlockOrder(order);
        setBlockNote(`Blocked directly from Order #${order.orderId || order.id}`);
        setIsBlockModalOpen(true);
    };

    const handleConfirmBlock = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedBlockOrder) return;
        const name = getDisplayCustomerName(selectedBlockOrder);
        const contact = getDisplayCustomerContact(selectedBlockOrder);
        const email = selectedBlockOrder.shippingAddress?.email || selectedBlockOrder.user?.email || selectedBlockOrder.customerEmail || selectedBlockOrder.email;
        const phone = contact || selectedBlockOrder.user?.phone || selectedBlockOrder.phone;

        const newItem: Partial<IBlacklistItem> = {
            subjectType: 'PHONE',
            customerName: name !== 'Unknown Customer' ? name : undefined,
            customerEmail: email || undefined,
            displayValue: phone || name,
            severity: blockSeverity,
            reasonCode: blockReason as any,
            note: blockNote,
            status: 'ACTIVE',
        };

        try {
            await saveBlacklistItem(newItem);
        } catch (e) {
            toast.error(getErrorMessage(e, "Could not add the customer to the blacklist."));
            return;
        }
        toast.success(`Customer "${name}" (${phone || 'Target'}) added to Blacklist successfully!`);
        setIsBlockModalOpen(false);
        setSelectedBlockOrder(null);
        fetchOrderList();
    };

    const handleViewDetail = (data: OrdersDataProps) => {
        navigate(`/order-detail/${data.id}`, { state: { orderData: data } });
    };

    const handleChat = (data: OrdersDataProps) => {
        navigate("/chat", {
            state: {
                autoSelectCustomerId: data.user?.id,
                prefillMessage: `Hi, regarding your order #${data.orderId}...`,
            },
        });
    };

    // Dropdown filter options
    const [openDropdown, setOpenDropdown] = useState<string | null>(null);
    const [customers, setCustomers] = useState<{ label: string; value: string }[]>([]);
    const customersApiUrl = apiConfig.site.customerListUrl;

    const fetchCustomersData = async () => {
        try {
            const result = await fetchData({ apiUrl: `${customersApiUrl}?role=customer` });
            setCustomers(result.customerList.map((cat: any) => ({ label: cat.name, value: cat.id })));
        } catch (error) {
            console.error("Failed to fetch customers:", error);
        }
    };

    useEffect(() => {
        fetchCustomersData();
    }, []);

    const dropdownOptions = useMemo(() => ({
        userId: customers,
        status: [
            { label: "Pending", value: "Pending" },
            { label: "Processing", value: "Processing" },
            { label: "Completed", value: "Completed" },
            { label: "Failed", value: "Failed" },
            { label: "Shipped", value: "Shipped" },
            { label: "Delivered", value: "Delivered" },
        ],
        paymentStatus: [
            { label: "Paid", value: "Paid" },
            { label: "Unpaid", value: "Unpaid" },
            { label: "Review Required", value: "Review Required" },
            { label: "Refunded", value: "Refunded" },
            { label: "Partially Refunded", value: "Partially Refunded" },
            { label: "Failed", value: "Failed" },
        ],
    }), [customers]);

    const sortedDataList = useMemo(() => {
        if (!dataList || !Array.isArray(dataList)) return [];
        return [...dataList].sort((a, b) => {
            const dateA = a.createdAt || (a as any).created_at || (a as any).date || (a as any).updatedAt;
            const dateB = b.createdAt || (b as any).created_at || (b as any).date || (b as any).updatedAt;

            const timeA = dateA ? new Date(dateA).getTime() : 0;
            const timeB = dateB ? new Date(dateB).getTime() : 0;

            const validA = !isNaN(timeA) ? timeA : 0;
            const validB = !isNaN(timeB) ? timeB : 0;

            if (validA && validB && validA !== validB) {
                return validB - validA;
            }
            if (validA && !validB) return -1;
            if (!validA && validB) return 1;

            return (b.orderId || b.id || "").localeCompare(a.orderId || a.id || "", undefined, { numeric: true });
        });
    }, [dataList]);

    const filteredDataList = useMemo(() => {
        if (!sortedDataList || sortedDataList.length === 0) return [];
        if (!searchQuery || !searchQuery.trim()) return sortedDataList;
        const q = searchQuery.toLowerCase().trim();
        return sortedDataList.filter((item) => {
            const orderId = (item.orderId || item.id || "").toLowerCase();
            const name = (getDisplayCustomerName(item) || "").toLowerCase();
            const phone = (getDisplayCustomerPhone(item) || getDisplayCustomerContact(item) || "").toLowerCase();
            const status = (item.status || "").toLowerCase();
            const paymentStatus = (item.paymentStatus || "").toLowerCase();
            return orderId.includes(q) || name.includes(q) || phone.includes(q) || status.includes(q) || paymentStatus.includes(q);
        });
    }, [sortedDataList, searchQuery]);

    const displayDataList = useMemo(() => {
        if (!filteredDataList || filteredDataList.length === 0) return [];
        if (filteredDataList.length > 10 && (!pageCount || pageCount <= 1)) {
            const startIndex = (currentPageNumber - 1) * 10;
            return filteredDataList.slice(startIndex, startIndex + 10);
        }
        return filteredDataList;
    }, [filteredDataList, currentPageNumber, pageCount]);

    if (isLoading) return <TableSkeleton />;

    return (
        <div className="p-3.5 sm:p-4 bg-[var(--ui-surface)] rounded-md border border-[var(--ui-border)] shadow-sm transition-colors duration-200">
            {/* Search and Filters */}
            <div className="flex justify-between items-center flex-wrap gap-3 mb-3">
                <Search
                    searchQuery={searchQuery || ""}
                    onSearchChange={(value) => {
                        if (setSearchQuery) setSearchQuery(value);
                        setCurrentPageNumber(1);
                    }}
                />
                <div className="flex flex-wrap items-center gap-3">
                    {(Object.entries(dropdownOptions) as [keyof typeof selectedFilters, any][]).map(([key, options]) => (
                        <DropdownFilter
                            key={key}
                            title={
                                key === "userId" ? "Customer"
                                : key === "status" ? "Status"
                                : key === "paymentStatus" ? "Payment Status"
                                : key
                            }
                            options={options}
                            // @ts-ignore
                            selectedOption={selectedFilters[key]}
                            isOpen={openDropdown === key}
                            onToggle={() => setOpenDropdown(openDropdown === key ? null : key)}
                            onSelect={(selected) => {
                                setSelectedFilters((prev) => ({ ...prev, [key]: selected }));
                                setCurrentPageNumber(1);
                                setOpenDropdown(null);
                            }}
                        />
                    ))}
                    <DateRangePicker
                        onDateChange={(start, end) => {
                            setSelectedFilters((prev) => ({
                                ...prev,
                                startDate: { label: start, value: start },
                                endDate: { label: end, value: end },
                            }));
                            setCurrentPageNumber(1);
                        }}
                        initialStartDate={selectedFilters.startDate?.value}
                        initialEndDate={selectedFilters.endDate?.value}
                    />
                </div>
            </div>

            {/* Table */}
            <div className="mt-2 w-full overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[1250px] cursor-pointer">
                    <thead className="bg-[var(--ui-surface-muted)]">
                        <tr className="text-[13px] font-semibold border-b border-[var(--ui-border)] text-[var(--ui-text-muted)]">
                            {tableHeaders.map(({ key, label }) => (
                                <th
                                    key={key}
                                    className={`px-4 py-2.5 font-semibold text-[var(--ui-text)] whitespace-nowrap ${key === "action" ? "text-right pr-6" : "text-left"}`}
                                >
                                    <span>{label}</span>
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="bg-[var(--ui-surface)] divide-y divide-[var(--ui-border)] rounded-md">
                        {displayDataList?.length > 0 ? (
                            displayDataList.map((data, index) => (
                                <tr
                                    key={data.id}
                                    className="border-b border-[var(--ui-border)] text-[var(--ui-text)] hover:bg-[var(--ui-surface-muted)] transition duration-200"
                                >
                                    {/* Product Image Thumbnail */}
                                    <td className="px-4 py-2.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                        {(() => {
                                            const imgUrl = getFirstProductImage(data);
                                            const itemCount = getProductItemCount(data);
                                            const firstItem = data.orderSummaries?.[0] || (data as any).items?.[0];
                                            const title = firstItem?.productName || "Ordered Product";

                                            return (
                                                <div
                                                    className="relative group w-9 h-9 flex-shrink-0 cursor-pointer"
                                                    onClick={() => navigate(`/order-detail/${data.id}`)}
                                                    title={title}
                                                >
                                                    {imgUrl ? (
                                                        <img
                                                            src={imgUrl}
                                                            alt={title}
                                                            className="w-9 h-9 rounded-md object-cover border border-[var(--ui-border)] shadow-xs bg-[var(--ui-surface-muted)] hover:scale-105 transition-transform duration-200"
                                                            onError={(e) => {
                                                                (e.target as HTMLElement).style.display = "none";
                                                                const fallback = (e.target as HTMLElement).nextElementSibling;
                                                                if (fallback) fallback.classList.remove("hidden");
                                                            }}
                                                        />
                                                    ) : null}
                                                    <div className={`w-9 h-9 rounded-md bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] flex items-center justify-center text-[var(--ui-text-muted)] ${imgUrl ? 'hidden' : ''}`}>
                                                        <FiPackage className="text-[var(--ui-text-muted)] text-base" />
                                                    </div>
                                                    {itemCount > 1 && (
                                                        <span className="absolute -bottom-1 -right-1 bg-gray-900 text-white text-[9px] font-bold rounded-full px-1.5 py-0.5 shadow leading-none">
                                                            +{itemCount - 1}
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </td>

                                    {/* Sl */}
                                    <td className="px-4 py-2.5 font-medium text-[var(--ui-text-muted)] text-sm whitespace-nowrap">
                                        {(currentPageNumber - 1) * 10 + index + 1}
                                    </td>

                                    {/* Order ID */}
                                    <td className="px-4 py-2.5 font-semibold text-[var(--primary-color)] text-sm whitespace-nowrap">
                                        #{data.orderId}
                                    </td>

                                    {/* Customer */}
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        {(() => {
                                            const isBlocked = Boolean((data as any).isBlacklisted || (data as any).riskLevel === 'CRITICAL');
                                            const isSuspicious = Boolean(!isBlocked && ((data as any).isSuspicious || (data as any).riskLevel === 'HIGH'));

                                            return (
                                                <div className="flex items-center gap-1.5 whitespace-nowrap">
                                                    <span className="font-medium text-[var(--ui-text)] text-sm">
                                                        {getDisplayCustomerName(data)}
                                                    </span>
                                                    {(data as any).isPhoneVerified ? (
                                                        <span className="px-1.5 py-0.5 text-[10px] bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold rounded border border-emerald-500/30 whitespace-nowrap">
                                                            ✓ Verified
                                                        </span>
                                                    ) : (
                                                        <span className="px-1.5 py-0.5 text-[10px] bg-amber-500/15 text-amber-600 dark:text-amber-400 font-medium rounded border border-amber-500/30 whitespace-nowrap">
                                                            Unverified
                                                        </span>
                                                    )}
                                                    {!(data as any).userId && (
                                                        <span className="px-1.5 py-0.5 text-[10px] bg-slate-500/15 text-slate-600 dark:text-slate-400 font-medium rounded border border-slate-500/30 whitespace-nowrap">
                                                            Guest
                                                        </span>
                                                    )}
                                                    {isBlocked && (
                                                        <span className="px-1.5 py-0.5 text-[10px] bg-red-500/15 text-red-400 font-bold rounded border border-red-500/30 whitespace-nowrap">
                                                            BLOCKED
                                                        </span>
                                                    )}
                                                    {isSuspicious && (
                                                        <span className="px-1.5 py-0.5 text-[10px] bg-amber-500/15 text-amber-400 font-bold rounded border border-amber-500/30 whitespace-nowrap">
                                                            SUSPICIOUS
                                                        </span>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </td>

                                    {/* Phone */}
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        {(() => {
                                            const custPhone = getDisplayCustomerPhone(data);
                                            const custContact = custPhone || getDisplayCustomerContact(data);
                                            return (
                                                <span className="text-xs text-[var(--ui-text-muted)] font-mono">
                                                    {custPhone || custContact || "N/A"}
                                                </span>
                                            );
                                        })()}
                                    </td>

                                    {/* Amount */}
                                    <td className="px-4 py-2.5 font-semibold text-[var(--ui-text)] text-sm whitespace-nowrap">
                                        ৳{Number(data.totalAmount || 0).toFixed(2)}
                                    </td>

                                    {/* Payment Method */}
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        {(() => {
                                            const latestPay = (data as any).payments?.[0];
                                            const method = (latestPay?.paymentMethod || (data as any).paymentMethod || "COD").toUpperCase();
                                            if (method.includes("BKASH")) return <span className="text-[10px] font-bold text-pink-600 bg-pink-500/15 border border-pink-500/30 px-2 py-0.5 rounded-md whitespace-nowrap">bKash</span>;
                                            if (method.includes("NAGAD")) return <span className="text-[10px] font-bold text-orange-600 bg-orange-500/15 border border-orange-500/30 px-2 py-0.5 rounded-md whitespace-nowrap">Nagad</span>;
                                            if (method.includes("ROCKET")) return <span className="text-[10px] font-bold text-purple-600 bg-purple-500/15 border border-purple-500/30 px-2 py-0.5 rounded-md whitespace-nowrap">Rocket</span>;
                                            if (method.includes("ONLINE") || method.includes("STRIPE")) return <span className="text-[10px] font-bold text-indigo-600 bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 rounded-md whitespace-nowrap">Stripe</span>;
                                            return <span className="text-[10px] font-semibold text-[var(--ui-text-muted)] bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] px-2 py-0.5 rounded-md whitespace-nowrap">{method}</span>;
                                        })()}
                                    </td>

                                    {/* Payment Status */}
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <span className={`px-2 py-0.5 text-[11px] font-semibold rounded-md inline-flex items-center whitespace-nowrap ${
                                            data.paymentStatus === "Paid"
                                                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                                                : data.paymentStatus === "Review Required"
                                                ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold animate-pulse"
                                                : data.paymentStatus === "Refunded" || data.paymentStatus === "Partially Refunded"
                                                ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                                                : "bg-red-500/15 text-red-400 border border-red-500/30"
                                        }`}>
                                            {data.paymentStatus}
                                        </span>
                                    </td>

                                    {/* Order Status */}
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <span className={`px-2.5 py-0.5 text-[11px] font-semibold rounded-md inline-flex items-center whitespace-nowrap ${getStatusBadgeClass(data.status)}`}>
                                            {data.status}
                                        </span>
                                    </td>

                                    {/* Date */}
                                    <td className="px-4 py-2.5 font-medium text-[var(--ui-text-muted)] text-xs whitespace-nowrap">
                                        {formatPrettyDateWithTime(
                                            data?.createdAt || (data as any)?.created_at || (data as any)?.date || (data as any)?.updatedAt
                                        )}
                                    </td>

                                    {/* Actions */}
                                    <td className="px-4 py-2.5 whitespace-nowrap">
                                        <div className="flex items-center justify-end gap-1.5 pr-2">
                                            {/* View Detail */}
                                            <button
                                                onClick={() => handleViewDetail(data)}
                                                title="View Detail"
                                                className="inline-flex items-center justify-center border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:border-[var(--primary-color)] hover:bg-[var(--ui-surface-muted)] cursor-pointer p-1.5 rounded-md transition duration-200"
                                            >
                                                <FiEye className="w-3.5 h-3.5" />
                                            </button>
                                            {/* Chat */}
                                            <button
                                                onClick={() => handleChat(data)}
                                                title="Chat with Customer"
                                                className="inline-flex items-center justify-center border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:border-[var(--primary-color)] hover:bg-[var(--ui-surface-muted)] cursor-pointer p-1.5 rounded-md transition duration-200"
                                            >
                                                <FiMessageSquare className="w-3.5 h-3.5" />
                                            </button>
                                            {/* Block Customer */}
                                            <button
                                                onClick={() => handleOpenBlockModal(data)}
                                                title="Block Customer / Add to Blacklist"
                                                className="inline-flex items-center justify-center border border-red-500/30 text-red-400 hover:text-red-300 hover:border-red-500 hover:bg-red-500/10 cursor-pointer p-1.5 rounded-md transition duration-200"
                                            >
                                                <FiShield className="w-3.5 h-3.5" />
                                            </button>
                                            {/* Cancel (open orders) */}
                                            {canCancelOrder(data) && (
                                                <button
                                                    onClick={() => setLifecycle({ action: "cancel", order: data })}
                                                    title="Cancel Order (stock and coupon are released)"
                                                    className="inline-flex items-center justify-center border border-red-500/30 text-red-400 hover:text-red-300 hover:border-red-500 hover:bg-red-500/10 cursor-pointer p-1.5 rounded-md transition duration-200"
                                                >
                                                    <FiXCircle className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                            {/* Archive (finished orders) */}
                                            {canArchiveOrder(data) && (
                                                <button
                                                    onClick={() => setLifecycle({ action: "archive", order: data })}
                                                    title="Archive Order (hide from list)"
                                                    className="inline-flex items-center justify-center border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:border-[var(--primary-color)] hover:bg-[var(--ui-surface-muted)] cursor-pointer p-1.5 rounded-md transition duration-200"
                                                >
                                                    <FiArchive className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                            {isArchived(data) && (
                                                <button
                                                    onClick={() => setLifecycle({ action: "unarchive", order: data })}
                                                    title="Unarchive Order"
                                                    className="inline-flex items-center justify-center border border-[var(--ui-border)] text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] hover:border-[var(--primary-color)] hover:bg-[var(--ui-surface-muted)] cursor-pointer p-1.5 rounded-md transition duration-200"
                                                >
                                                    <FiRotateCcw className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={tableHeaders.length} className="px-4 py-3 text-center italic text-[var(--ui-text-muted)]">
                                    <EmptyState
                                        title="No orders found."
                                        description="Try adjusting filters or check back later!"
                                    />
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <OrderLifecycleModal
                action={lifecycle?.action ?? null}
                order={lifecycle?.order ?? null}
                onClose={() => setLifecycle(null)}
                onDone={() => fetchOrderList()}
            />

            {pageCount > 1 && (
                <div className="flex justify-end">
                    <Pagination
                        pageCount={pageCount}
                        currentPageNumber={currentPageNumber}
                        handlePagination={handlePagination}
                    />
                </div>
            )}

            {/* Quick Block Modal */}
            {isBlockModalOpen && selectedBlockOrder && (
                <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
                    <div className="bg-[var(--ui-surface)] text-[var(--ui-text)] rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-[var(--ui-border)]">
                        <div className="flex items-center gap-2 pb-2 border-b border-[var(--ui-border)]">
                            <FiShield className="w-5 h-5 text-red-500" />
                            <h3 className="text-lg font-bold text-[var(--ui-text)]">Block Customer</h3>
                        </div>

                        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-xs text-red-400 space-y-1">
                            <p className="font-semibold">Customer Information:</p>
                            <p><strong>Name:</strong> {getDisplayCustomerName(selectedBlockOrder)}</p>
                            <p><strong>Phone:</strong> {getDisplayCustomerContact(selectedBlockOrder) || 'N/A'}</p>
                            <p><strong>Email:</strong> {selectedBlockOrder.shippingAddress?.email || selectedBlockOrder.user?.email || selectedBlockOrder.customerEmail || selectedBlockOrder.email || 'N/A'}</p>
                            <p><strong>Order ID:</strong> #{selectedBlockOrder.orderId || selectedBlockOrder.id}</p>
                        </div>

                        <form onSubmit={handleConfirmBlock} className="space-y-3 text-left">
                            <div>
                                <label className="block text-xs font-bold text-[var(--ui-text-muted)] mb-1">
                                    Enforcement Severity
                                </label>
                                <select
                                    value={blockSeverity}
                                    onChange={(e) => setBlockSeverity(e.target.value as any)}
                                    className="w-full border border-[var(--ui-border)] rounded-lg p-2 text-xs bg-[var(--ui-surface)] text-[var(--ui-text)] focus:ring-1 focus:ring-red-500 outline-none"
                                >
                                    <option value="HARD_BLOCK">HARD BLOCK (Refuse Checkout & Fraud Prevention)</option>
                                    <option value="SUSPICIOUS_FLAG">SUSPICIOUS FLAG (Allow Checkout + Force Manual Review)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[var(--ui-text-muted)] mb-1">
                                    Reason Code
                                </label>
                                <select
                                    value={blockReason}
                                    onChange={(e) => setBlockReason(e.target.value)}
                                    className="w-full border border-[var(--ui-border)] rounded-lg p-2 text-xs bg-[var(--ui-surface)] text-[var(--ui-text)] focus:ring-1 focus:ring-red-500 outline-none"
                                >
                                    <option value="FRAUD_HISTORY">FRAUD_HISTORY (Repeated fake orders or fraud)</option>
                                    <option value="CHARGEBACK_RISK">CHARGEBACK_RISK (High chargeback / dispute risk)</option>
                                    <option value="SUSPICIOUS_BEHAVIOR">SUSPICIOUS_BEHAVIOR (Abusive ordering pattern)</option>
                                    <option value="ADMIN_REQUEST">ADMIN_REQUEST (Direct admin decision)</option>
                                    <option value="POLICY_VIOLATION">POLICY_VIOLATION (Store rules violation)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-[var(--ui-text-muted)] mb-1">
                                    Admin Note / Reference
                                </label>
                                <textarea
                                    rows={2}
                                    value={blockNote}
                                    onChange={(e) => setBlockNote(e.target.value)}
                                    className="w-full border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] rounded-lg p-2 text-xs focus:ring-1 focus:ring-red-500 outline-none resize-none"
                                    placeholder="Enter reason for blocking this customer..."
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsBlockModalOpen(false);
                                        setSelectedBlockOrder(null);
                                    }}
                                    className="px-4 py-2 bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-sunken)] border border-[var(--ui-border)] text-[var(--ui-text)] font-semibold text-xs rounded-lg cursor-pointer transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-semibold text-xs rounded-lg cursor-pointer transition"
                                >
                                    Confirm Block Customer
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default OrderTable;

