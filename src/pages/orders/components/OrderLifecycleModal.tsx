import { useEffect, useState } from "react";
import { FiArchive, FiRotateCcw, FiXCircle } from "react-icons/fi";
import { useAPI } from "../../../hooks/useApi";
import apiConfig from "../../../config/api.json";
import { orderQueryKey } from "../../../config/query-key";
import { LifecycleOrder, OrderLifecycleAction, lifecycleUrl } from "../utils/order-lifecycle";

interface OrderLifecycleModalProps {
    action: OrderLifecycleAction | null;
    order: LifecycleOrder | null;
    onClose: () => void;
    /** Called after the server accepted the action. */
    onDone: () => void;
}

const COPY: Record<OrderLifecycleAction, { title: string; body: string; confirm: string; danger: boolean }> = {
    cancel: {
        title: "Cancel order",
        body:
            "The order's stock goes back to inventory and its coupon use is released. " +
            "If the customer already paid, a refund is queued. This can't be undone.",
        confirm: "Cancel order",
        danger: true,
    },
    archive: {
        title: "Archive order",
        body: "The order is hidden from the default list. Stock, payments and reports are not changed. You can unarchive it from the Archived tab.",
        confirm: "Archive",
        danger: false,
    },
    unarchive: {
        title: "Unarchive order",
        body: "The order goes back to the default order list.",
        confirm: "Unarchive",
        danger: false,
    },
};

const ICONS: Record<OrderLifecycleAction, JSX.Element> = {
    cancel: <FiXCircle className="text-2xl text-red-500" />,
    archive: <FiArchive className="text-2xl text-[var(--primary-color)]" />,
    unarchive: <FiRotateCcw className="text-2xl text-[var(--primary-color)]" />,
};

/** Confirms Cancel / Archive / Unarchive for one order and calls the matching endpoint. */
const OrderLifecycleModal = ({ action, order, onClose, onDone }: OrderLifecycleModalProps) => {
    const { handleApiMutation, postMutation } = useAPI();
    const [reason, setReason] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        setReason("");
        setIsSubmitting(false);
    }, [action, order?.id]);

    if (!action || !order) return null;
    const copy = COPY[action];

    const handleConfirm = async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        const body: Record<string, unknown> = action === "cancel" && reason.trim() ? { reason: reason.trim() } : {};
        const result = await handleApiMutation({
            mutation: postMutation,
            url: lifecycleUrl(apiConfig.order.orderListUrl, order.id, action),
            body,
            invalidateQueryKey: [orderQueryKey],
            showSuccessMessage: true,
            showErrorMessage: true,
            requiredFields: [],
        });
        setIsSubmitting(false);
        if (result?.success) {
            onDone();
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs z-[9999] p-2">
            <div
                className="bg-[var(--ui-surface)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-xl shadow-2xl w-full max-w-[420px] p-6 sm:p-8"
                role="dialog"
                aria-labelledby="order-lifecycle-title"
            >
                <div className="flex flex-col items-center text-center">
                    <div className={`p-3 rounded-full border ${copy.danger ? "bg-red-500/10 border-red-500/20" : "bg-[var(--ui-surface-muted)] border-[var(--ui-border)]"}`}>
                        {ICONS[action]}
                    </div>
                    <h2 id="order-lifecycle-title" className="text-lg font-bold mt-3">
                        {copy.title} #{order.orderId || order.id}
                    </h2>
                    <p className="text-sm text-[var(--ui-text-muted)] mt-1">{copy.body}</p>
                </div>

                {action === "cancel" && (
                    <label className="block mt-4 text-left">
                        <span className="text-xs font-semibold text-[var(--ui-text-muted)]">Reason (optional, kept in the order history)</span>
                        <textarea
                            value={reason}
                            maxLength={300}
                            rows={2}
                            onChange={(e) => setReason(e.target.value)}
                            className="mt-1 w-full px-3 py-2 text-sm border border-[var(--ui-border)] rounded-lg bg-[var(--ui-surface)] text-[var(--ui-text)] focus:outline-none focus:border-[var(--primary-color)]"
                            placeholder="e.g. Customer asked to cancel on the phone"
                        />
                    </label>
                )}

                <div className="flex justify-center gap-3 mt-6">
                    <button
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="px-4 py-2 bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] rounded-md cursor-pointer hover:bg-[var(--ui-surface-sunken)] transition disabled:opacity-50"
                    >
                        Go back
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={isSubmitting}
                        className={`px-4 py-2 text-white rounded-md cursor-pointer transition font-semibold disabled:opacity-50 ${
                            copy.danger ? "bg-red-600 hover:bg-red-700" : "bg-[var(--primary-color)] hover:opacity-90"
                        }`}
                    >
                        {isSubmitting ? "Working…" : copy.confirm}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default OrderLifecycleModal;
