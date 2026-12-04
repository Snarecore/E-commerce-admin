import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiPrinter } from "react-icons/fi";
import PageHeader from "../../components/cards/PageHeader";
import { useAPI } from "../../hooks/useApi";
import apiConfig from "../../config/api.json";
import {
	OrderInvoiceDocument,
	buildInvoiceFromOrder,
	printInvoiceElement,
	useStoreProfile,
} from "../../components/invoice/OrderInvoice";

const InvoiceView = () => {
	const location = useLocation();
	const navigate = useNavigate();
	const { id } = useParams<{ id: string }>();
	const { fetchData } = useAPI();
	const { data: store } = useStoreProfile();
	const printRef = useRef<HTMLDivElement>(null);

	// Router state is only trusted when it is a full order (dashboard lists pass a slim row without items)
	const stateOrder = location.state?.orderData;
	const hasFullState = Array.isArray(stateOrder?.orderSummaries) && stateOrder.orderSummaries.length > 0;

	const [order, setOrder] = useState<any>(hasFullState ? stateOrder : null);
	const [isLoading, setIsLoading] = useState(!hasFullState);

	// Direct visits, refreshes and slim router state: load the full order by id
	useEffect(() => {
		if (order || !id) return;
		const cleanId = String(id).replace(/^#/, "").trim();
		setIsLoading(true);
		fetchData({ apiUrl: `${apiConfig.order.orderDetailUrl}/${cleanId}` })
			.then((res: any) => {
				const single = res?.data && typeof res.data === "object" && !Array.isArray(res.data) ? res.data : res;
				if (single && (single.id || single.orderId)) setOrder(single);
			})
			.finally(() => setIsLoading(false));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [id]);

	const invoice = useMemo(() => (order ? buildInvoiceFromOrder(order) : null), [order]);

	if (isLoading) {
		return <div className="flex items-center justify-center h-64 text-[var(--ui-text-muted)] text-sm">Loading invoice...</div>;
	}

	if (!invoice) {
		return (
			<div className="p-6 bg-[var(--ui-surface)] text-center text-red-500 font-semibold rounded-lg border border-[var(--ui-border)]">
				Order data not found. Please go back to the order list.
			</div>
		);
	}

	return (
		<div className="flex flex-col gap-3.5">
			<div className="flex items-center justify-between flex-wrap gap-3">
				<PageHeader headerTitle="Invoice" headerDescription={`Invoice for order #${invoice.invoiceNo}`} />
				<div className="flex items-center gap-2">
					<button
						type="button"
						onClick={() => navigate(-1)}
						className="flex items-center gap-2 text-sm text-[var(--ui-text-muted)] hover:text-[var(--primary-color)] border border-[var(--ui-border)] hover:border-[var(--primary-color)] px-4 py-2 rounded-lg transition-all cursor-pointer"
					>
						<FiArrowLeft className="w-4 h-4" />
						Back
					</button>
					<button
						type="button"
						onClick={() => printInvoiceElement(printRef.current, `Invoice - ${invoice.invoiceNo}`)}
						className="flex items-center gap-2 text-sm font-semibold text-white bg-[var(--primary-color)] hover:opacity-95 px-4 py-2 rounded-lg transition-all cursor-pointer shadow-sm"
					>
						<FiPrinter className="w-4 h-4" />
						Print Invoice
					</button>
				</div>
			</div>

			<div className="w-full max-w-[820px] mx-auto overflow-x-auto">
				<div className="min-w-[680px]">
					<OrderInvoiceDocument ref={printRef} invoice={invoice} store={store} />
				</div>
			</div>
		</div>
	);
};

export default InvoiceView;
