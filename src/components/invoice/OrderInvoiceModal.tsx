import { useMemo, useRef } from "react";
import { FiPrinter } from "react-icons/fi";
import Modal from "../modals/CommonModal";
import { OrderInvoiceDocument, buildInvoiceFromOrder, printInvoiceElement, useStoreProfile } from "./OrderInvoice";

interface OrderInvoiceModalProps {
	isOpen: boolean;
	onClose: () => void;
	order: any | null;
}

const OrderInvoiceModal = ({ isOpen, onClose, order }: OrderInvoiceModalProps) => {
	const printRef = useRef<HTMLDivElement>(null);
	const { data: store } = useStoreProfile();
	const invoice = useMemo(() => (order ? buildInvoiceFromOrder(order) : null), [order]);

	if (!isOpen || !invoice) return null;

	return (
		<Modal
			isOpen={isOpen}
			onClose={onClose}
			title={`Invoice #${invoice.invoiceNo}`}
			width="w-full max-w-[800px]"
			footerButtons={
				<>
					<button
						type="button"
						onClick={onClose}
						className="px-4 py-1.5 text-xs font-semibold text-[var(--ui-text)] bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-sunken)] border border-[var(--ui-border)] rounded-md transition-colors cursor-pointer"
					>
						Close
					</button>
					<button
						type="button"
						onClick={() => printInvoiceElement(printRef.current, `Invoice - ${invoice.invoiceNo}`)}
						className="px-5 py-1.5 text-xs font-bold text-white bg-[var(--primary-color)] hover:opacity-95 rounded-md transition-all cursor-pointer flex items-center gap-1.5 shadow-sm active:scale-95"
					>
						<FiPrinter className="w-3.5 h-3.5" />
						Print Invoice
					</button>
				</>
			}
		>
			<OrderInvoiceDocument ref={printRef} invoice={invoice} store={store} />
		</Modal>
	);
};

export default OrderInvoiceModal;
