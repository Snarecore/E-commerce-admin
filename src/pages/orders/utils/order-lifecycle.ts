/**
 * Which lifecycle actions an admin may take on an order. Mirrors the backend rules
 * (OrdersService.cancelOrder / setArchived), so buttons only appear where the server will
 * accept them. The server still decides; these only hide actions that would be refused.
 *
 * Orders are never deleted:
 * - Cancel: an order that is still open. The server releases its stock and coupon use, and
 *   queues a refund when it was paid.
 * - Archive: a finished order. It is only hidden from the default list; stock is untouched.
 */
export type OrderLifecycleAction = "cancel" | "archive" | "unarchive";

export interface LifecycleOrder {
    id: string;
    orderId?: string;
    status?: string;
    paymentStatus?: string;
    archivedAt?: string | Date | null;
}

const ADMIN_CANCELLABLE_STATUSES = new Set(["Pending", "Order Placed", "Processing"]);
const ARCHIVABLE_STATUSES = new Set(["Cancelled", "Rejected", "Failed", "Delivered", "Completed", "Returned"]);

export const isArchived = (order: LifecycleOrder | null | undefined): boolean => Boolean(order?.archivedAt);

export const canCancelOrder = (order: LifecycleOrder | null | undefined): boolean =>
    Boolean(order && !isArchived(order) && ADMIN_CANCELLABLE_STATUSES.has(order.status || ""));

export const canArchiveOrder = (order: LifecycleOrder | null | undefined): boolean =>
    Boolean(
        order &&
            !isArchived(order) &&
            ARCHIVABLE_STATUSES.has(order.status || "") &&
            order.paymentStatus !== "Review Required"
    );

export const lifecycleUrl = (baseUrl: string, orderUuid: string, action: OrderLifecycleAction): string =>
    `${baseUrl}/${encodeURIComponent(orderUuid)}/${action}`;
