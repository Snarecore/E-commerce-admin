import { FormEvent, useEffect, useState } from "react";
import toast from "react-hot-toast";
import Modal from "../../../components/modals/CommonModal";
import { getDisplayCustomerName, getDisplayCustomerContact } from "../../../utils/order-utils";
import { saveBlacklistItem } from "../../../utils/blacklist-storage";
import { getErrorMessage } from "../../../services/api-service";
import { IBlacklistItem } from "../../settings/blacklist/BlacklistPage";

export type BlockSeverity = "HARD_BLOCK" | "SUSPICIOUS_FLAG";

const REASON_OPTIONS = [
    { value: "FRAUD_HISTORY", label: "FRAUD_HISTORY (Repeated fake orders or fraud)" },
    { value: "CHARGEBACK_RISK", label: "CHARGEBACK_RISK (High chargeback / dispute risk)" },
    { value: "SUSPICIOUS_BEHAVIOR", label: "SUSPICIOUS_BEHAVIOR (Abusive ordering pattern)" },
    { value: "ADMIN_REQUEST", label: "ADMIN_REQUEST (Direct admin decision)" },
    { value: "POLICY_VIOLATION", label: "POLICY_VIOLATION (Store rules violation)" },
] as const;

type ReasonCode = (typeof REASON_OPTIONS)[number]["value"];

const getCustomerEmail = (order: any): string | undefined =>
    order?.shippingAddress?.email || order?.user?.email || order?.customerEmail || order?.email || undefined;

interface BlockCustomerModalProps {
    /** The order whose customer is being blocked. The modal is open while this is set. */
    order: any | null;
    onClose: () => void;
    /** Called after the customer was saved to the blacklist. */
    onBlocked?: (severity: BlockSeverity) => void;
}

const fieldClass =
    "w-full border border-[var(--ui-border)] rounded-lg p-2 text-xs bg-[var(--ui-surface)] text-[var(--ui-text)] focus:ring-1 focus:ring-red-500 outline-none";

/** Adds an order's customer to the blacklist. Shared by the order list and the order detail page. */
const BlockCustomerModal = ({ order, onClose, onBlocked }: BlockCustomerModalProps) => {
    const [severity, setSeverity] = useState<BlockSeverity>("HARD_BLOCK");
    const [reason, setReason] = useState<ReasonCode>("FRAUD_HISTORY");
    const [note, setNote] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    const orderRef = order ? order.orderId || order.id : "";

    // Start every block with fresh defaults for the order being blocked.
    useEffect(() => {
        if (!order) return;
        setSeverity("HARD_BLOCK");
        setReason("FRAUD_HISTORY");
        setNote(`Blocked directly from Order #${orderRef}`);
    }, [order, orderRef]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!order || isSaving) return;

        const name = getDisplayCustomerName(order);
        const phone = getDisplayCustomerContact(order) || order.user?.phone || order.phone;
        const email = getCustomerEmail(order);

        const item: Partial<IBlacklistItem> = {
            subjectType: "PHONE",
            customerName: name !== "Unknown Customer" ? name : undefined,
            customerEmail: email,
            displayValue: phone || name,
            severity,
            reasonCode: reason,
            note,
            status: "ACTIVE",
        };

        setIsSaving(true);
        try {
            await saveBlacklistItem(item);
        } catch (err) {
            toast.error(getErrorMessage(err, "Could not add the customer to the blacklist."));
            return;
        } finally {
            setIsSaving(false);
        }
        toast.success(`Customer "${name}" (${phone || "Target"}) added to Blacklist successfully!`);
        onBlocked?.(severity);
        onClose();
    };

    return (
        <Modal isOpen={Boolean(order)} title="Block Customer" onClose={onClose} width="w-full max-w-md">
            {order && (
                <div className="space-y-4">
                    <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-xs text-red-400 space-y-1">
                        <p className="font-semibold">Customer Information:</p>
                        <p><strong>Name:</strong> {getDisplayCustomerName(order)}</p>
                        <p><strong>Phone:</strong> {getDisplayCustomerContact(order) || "N/A"}</p>
                        <p><strong>Email:</strong> {getCustomerEmail(order) || "N/A"}</p>
                        <p><strong>Order ID:</strong> #{orderRef}</p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-3 text-left">
                        <div>
                            <label htmlFor="block-severity" className="block text-xs font-bold text-[var(--ui-text-muted)] mb-1">
                                Enforcement Severity
                            </label>
                            <select
                                id="block-severity"
                                value={severity}
                                onChange={(e) => setSeverity(e.target.value as BlockSeverity)}
                                className={fieldClass}
                            >
                                <option value="HARD_BLOCK">HARD BLOCK (Refuse Checkout & Fraud Prevention)</option>
                                <option value="SUSPICIOUS_FLAG">SUSPICIOUS FLAG (Allow Checkout + Force Manual Review)</option>
                            </select>
                        </div>

                        <div>
                            <label htmlFor="block-reason" className="block text-xs font-bold text-[var(--ui-text-muted)] mb-1">
                                Reason Code
                            </label>
                            <select
                                id="block-reason"
                                value={reason}
                                onChange={(e) => setReason(e.target.value as ReasonCode)}
                                className={fieldClass}
                            >
                                {REASON_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>{option.label}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label htmlFor="block-note" className="block text-xs font-bold text-[var(--ui-text-muted)] mb-1">
                                Admin Note / Reference
                            </label>
                            <textarea
                                id="block-note"
                                rows={2}
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                className={`${fieldClass} resize-none`}
                                placeholder="Enter reason for blocking this customer..."
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 bg-[var(--ui-surface-muted)] hover:bg-[var(--ui-surface-sunken)] border border-[var(--ui-border)] text-[var(--ui-text)] font-semibold text-xs rounded-lg cursor-pointer transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white font-semibold text-xs rounded-lg cursor-pointer transition"
                            >
                                {isSaving ? "Blocking..." : "Confirm Block Customer"}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </Modal>
    );
};

export default BlockCustomerModal;
