import React, { forwardRef, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import moment from "moment";
import apiConfig from "../../config/api.json";
import { getData } from "../../services/api-service";
import { extractCmsData } from "../../utils/cms-utils";
import { getDisplayCustomerName, getDisplayCustomerPhone } from "../../utils/order-utils";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export interface InvoiceLineItem {
	id?: string | number;
	productName: string;
	size?: string;
	price: number;
	quantity: number;
	total: number;
}

export interface InvoiceData {
	invoiceNo: string;
	date?: string;
	customerName: string;
	customerPhone?: string;
	customerEmail?: string;
	customerAddress?: string;
	paymentMethod?: string;
	paymentStatus?: string;
	orderStatus?: string;
	courierName?: string;
	trackingId?: string;
	couponCode?: string;
	items: InvoiceLineItem[];
	subtotal: number;
	discount: number;
	deliveryCharge: number;
	grandTotal: number;
	paidAmount: number;
	dueAmount: number;
	notes?: string;
}

export interface StoreProfile {
	name: string;
	logo?: string;
	address?: string;
	phone?: string;
	helpline?: string;
	email?: string;
}

const DEFAULT_STORE_NAME = "Fashion Time";

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const toNum = (v: unknown): number => {
	const n = Number(v);
	return Number.isFinite(n) ? n : 0;
};

export const formatMoney = (v: number): string =>
	toNum(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Converts an amount to English words in Taka, e.g. "One thousand two hundred taka only". */
export function numberToWords(num: number): string {
	const n = Math.floor(Math.abs(toNum(num)));
	if (n === 0) return "Zero taka only";

	const ones = [
		"", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
		"Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
		"Seventeen", "Eighteen", "Nineteen",
	];
	const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

	const twoDigits = (x: number): string =>
		x < 20 ? ones[x] : tens[Math.floor(x / 10)] + (x % 10 ? " " + ones[x % 10] : "");
	const threeDigits = (x: number): string => {
		const h = Math.floor(x / 100);
		const r = x % 100;
		return [h ? `${ones[h]} hundred` : "", r ? twoDigits(r) : ""].filter(Boolean).join(" ");
	};

	// South-Asian grouping: crore, lakh, thousand, hundred
	const crore = Math.floor(n / 10000000);
	const lakh = Math.floor((n % 10000000) / 100000);
	const thousand = Math.floor((n % 100000) / 1000);
	const rest = n % 1000;

	const parts = [
		crore ? `${threeDigits(crore)} crore` : "",
		lakh ? `${twoDigits(lakh)} lakh` : "",
		thousand ? `${twoDigits(thousand)} thousand` : "",
		rest ? threeDigits(rest) : "",
	].filter(Boolean);

	const sentence = parts.join(" ").toLowerCase();
	return sentence.charAt(0).toUpperCase() + sentence.slice(1) + " taka only";
}

const parseMaybeJson = (val: any) => {
	if (typeof val === "string") {
		const t = val.trim();
		if (t.startsWith("{") || t.startsWith("[")) {
			try {
				return JSON.parse(t);
			} catch {
				return val;
			}
		}
	}
	return val;
};

/** Maps a raw order object (list row or detail response) into invoice data. */
export function buildInvoiceFromOrder(order: any): InvoiceData {
	const o = order || {};
	const rawItems: any[] = Array.isArray(o.orderSummaries) ? o.orderSummaries : Array.isArray(o.items) ? o.items : [];

	const items: InvoiceLineItem[] = rawItems.map((it, idx) => {
		const price = toNum(it.price);
		const quantity = toNum(it.quantity) || 1;
		return {
			id: it.id ?? idx,
			productName: it.productName || it.name || "Product",
			size: it.selectedSize || it.size || undefined,
			price,
			quantity,
			total: it.subtotal !== undefined && it.subtotal !== null ? toNum(it.subtotal) : price * quantity,
		};
	});

	const itemsTotal = items.reduce((s, it) => s + it.total, 0);
	const subtotal = o.subtotal !== undefined && o.subtotal !== null ? toNum(o.subtotal) : itemsTotal;
	const discount = toNum(o.discountAmount);
	const deliveryCharge = toNum(o.deliveryCharge);
	const grandTotal =
		o.totalAmount !== undefined && o.totalAmount !== null
			? toNum(o.totalAmount)
			: subtotal - discount + deliveryCharge;

	const paymentStatus: string = o.paymentStatus || "";
	const isPaid = paymentStatus === "Paid" || paymentStatus === "Partially Refunded" || paymentStatus === "Refunded";
	const paidAmount = isPaid ? grandTotal : 0;

	const addr = parseMaybeJson(o.shippingAddress);
	const addressText =
		addr && typeof addr === "object"
			? [addr.address, addr.area, addr.city].filter((p) => typeof p === "string" && p.trim()).join(", ")
			: typeof addr === "string"
				? addr
				: "";

	const latestPay = Array.isArray(o.payments) && o.payments.length > 0 ? o.payments[0] : null;

	return {
		invoiceNo: String(o.orderId || o.id || ""),
		date: o.createdAt,
		customerName: getDisplayCustomerName(o),
		customerPhone: getDisplayCustomerPhone(o) || undefined,
		customerEmail: (addr && typeof addr === "object" && addr.email) || o.user?.email || o.customerEmail || o.email || undefined,
		customerAddress: addressText || undefined,
		paymentMethod: latestPay?.paymentMethod || latestPay?.gateway || o.paymentMethod || undefined,
		paymentStatus: paymentStatus || undefined,
		orderStatus: o.status || undefined,
		courierName: o.courierName || undefined,
		trackingId: o.trackingId || undefined,
		couponCode: o.couponCode || undefined,
		items,
		subtotal,
		discount,
		deliveryCharge,
		grandTotal,
		paidAmount,
		dueAmount: Math.max(grandTotal - paidAmount, 0),
		notes: o.specialNote || undefined,
	};
}

/** Store identity for the invoice header, sourced from Header & Footer CMS settings. */
export function useStoreProfile() {
	return useQuery<StoreProfile>({
		queryKey: ["invoice-store-profile"],
		staleTime: 5 * 60 * 1000,
		queryFn: async () => {
			// Branding is optional on an invoice: fall back to defaults if it cannot be loaded
			const res: any = await getData({ url: apiConfig.setting.headerFooterCms }).catch(() => null);
			const cms: any = extractCmsData(res ? res.data ?? res : null) || {};
			return {
				name: DEFAULT_STORE_NAME,
				logo: typeof cms.headerLogo === "string" ? cms.headerLogo : undefined,
				address: cms.contactAddress || undefined,
				phone: cms.contactPhone || undefined,
				helpline: cms.helpline || undefined,
				email: cms.contactEmail || undefined,
			};
		},
	});
}

/* ------------------------------------------------------------------ */
/* Print                                                               */
/* ------------------------------------------------------------------ */

const PRINT_TARGET_CLASS = "order-invoice-print-target";

/** Prints the given invoice element on an A4 page in a clean window, keeping inline styles intact. */
export function printInvoiceElement(element: HTMLElement | null, title: string) {
	if (!element) return;

	const printWindow = window.open("", "_blank", "width=880,height=960");

	// Popup blocked: fall back to printing the current page with everything else hidden
	if (!printWindow) {
		const style = document.createElement("style");
		style.media = "print";
		style.textContent = `
			@page { size: A4 portrait; margin: 8mm 10mm; }
			body * { visibility: hidden !important; }
			.${PRINT_TARGET_CLASS}, .${PRINT_TARGET_CLASS} * { visibility: visible !important; }
			.${PRINT_TARGET_CLASS} {
				position: fixed !important; top: 0 !important; left: 0 !important; width: 100% !important;
				border: none !important; border-radius: 0 !important; box-shadow: none !important;
			}
		`;
		document.head.appendChild(style);
		try {
			window.print();
		} finally {
			style.remove();
		}
		return;
	}

	const doc = printWindow.document;
	doc.open();
	doc.write(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<style>
	* { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; box-sizing: border-box !important; }
	@page { size: A4 portrait; margin: 8mm 10mm; }
	html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #ffffff !important; color: #0f172a;
		font-family: Arial, Helvetica, sans-serif; font-size: 11px; line-height: 1.35; -webkit-font-smoothing: antialiased; }
	.a4-container { width: 100%; min-height: 277mm; margin: 0 auto; display: flex; flex-direction: column; }
	#print-root > div { flex: 1; display: flex !important; flex-direction: column !important; min-height: 277mm !important;
		border: none !important; box-shadow: none !important; border-radius: 0 !important; }
	table { border-collapse: collapse; width: 100%; }
</style>
</head>
<body><div id="print-root" class="a4-container"></div></body>
</html>`);
	doc.close();
	doc.title = title;

	// Clone the DOM node rather than writing HTML strings, so order data can't inject markup
	doc.getElementById("print-root")?.appendChild(element.cloneNode(true));

	printWindow.focus();
	setTimeout(() => {
		try {
			printWindow.print();
		} catch (err) {
			console.error("Invoice print failed:", err);
		}
	}, 300);
	printWindow.onafterprint = () => printWindow.close();
}

/* ------------------------------------------------------------------ */
/* Printable A4 document                                               */
/* ------------------------------------------------------------------ */

const BORDER = "1px solid #64748b";
const BOX_BORDER = "1px solid #475569";
const mono: React.CSSProperties = { fontFamily: "monospace", fontVariantNumeric: "tabular-nums" };

const th = (extra: React.CSSProperties = {}): React.CSSProperties => ({
	border: BORDER,
	padding: "5px 6px",
	fontWeight: 400,
	whiteSpace: "nowrap",
	...extra,
});
const td = (extra: React.CSSProperties = {}): React.CSSProperties => ({ border: BORDER, padding: "4px 6px", ...extra });

const InfoRow = ({ label, value, labelWidth, valueStyle }: { label: string; value: React.ReactNode; labelWidth?: number; valueStyle?: React.CSSProperties }) => (
	<tr>
		<td style={{ width: labelWidth, padding: "1px 0", verticalAlign: "top", whiteSpace: "nowrap" }}>{label}</td>
		<td style={{ width: 10, padding: "1px 6px", verticalAlign: "top", whiteSpace: "nowrap" }}>:</td>
		<td style={{ padding: "1px 0", ...valueStyle }}>{value}</td>
	</tr>
);

const TotalRow = ({ label, value, style }: { label: string; value: string; style?: React.CSSProperties }) => (
	<tr style={style}>
		<td style={{ textAlign: "right", padding: "1.5px 8px 1.5px 0", color: style?.color ?? "#334155", whiteSpace: "nowrap" }}>{label}</td>
		<td style={{ width: 10, textAlign: "center" }}>:</td>
		<td style={{ textAlign: "right", width: 92, ...mono }}>{value}</td>
	</tr>
);

const statusBadge = (status?: string) => {
	const s = (status || "").toLowerCase();
	if (s === "paid") return { color: "#047857", bg: "#ecfdf5", border: "#a7f3d0" };
	if (s.includes("refund")) return { color: "#1d4ed8", bg: "#eff6ff", border: "#bfdbfe" };
	if (s === "review required") return { color: "#b45309", bg: "#fffbeb", border: "#fde68a" };
	return { color: "#b91c1c", bg: "#fef2f2", border: "#fecaca" };
};

export interface OrderInvoiceDocumentProps {
	invoice: InvoiceData;
	store?: StoreProfile;
}

export const OrderInvoiceDocument = forwardRef<HTMLDivElement, OrderInvoiceDocumentProps>(({ invoice: inv, store }, ref) => {
	const words = useMemo(() => numberToWords(inv.grandTotal), [inv.grandTotal]);
	const totalQty = inv.items.reduce((s, it) => s + it.quantity, 0);
	const badge = statusBadge(inv.paymentStatus);
	const payMode = (() => {
		const raw = String(inv.paymentMethod || "").trim().toUpperCase();
		if (raw) return raw;
		return inv.dueAmount > 0 ? "COD" : "PAID";
	})();
	const phones = [store?.phone, store?.helpline].filter((p, i, arr) => p && arr.indexOf(p) === i);

	return (
		<div
			ref={ref}
			className={PRINT_TARGET_CLASS}
			style={{
				backgroundColor: "#ffffff",
				color: "#000000",
				padding: "22px 26px",
				fontFamily: "Arial, Helvetica, sans-serif",
				fontSize: "11px",
				lineHeight: 1.35,
				display: "flex",
				flexDirection: "column",
				minHeight: 540,
				border: "1px solid #cbd5e1",
				borderRadius: 2,
			}}
		>
			{/* 1. Store header: logo + name, address and contacts */}
			<div style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", marginBottom: 8 }}>
				{store?.logo && (
					<img
						src={store.logo}
						alt="Logo"
						style={{ maxHeight: 54, maxWidth: 90, width: "auto", height: "auto", objectFit: "contain", flexShrink: 0 }}
					/>
				)}
				<div style={{ flex: 1 }}>
					<h1 style={{ color: "#000", fontSize: 19, fontWeight: 400, letterSpacing: "-0.2px", lineHeight: 1.15, margin: 0 }}>
						{store?.name || DEFAULT_STORE_NAME}
					</h1>
					{store?.address && <div style={{ fontSize: 10.5, marginTop: 1.5, lineHeight: 1.3 }}>{store.address}</div>}
					<div style={{ fontSize: 10, marginTop: 1.5, lineHeight: 1.35 }}>
						{phones.length > 0 && <div>Phone: {phones.join(", ")}</div>}
						{store?.email && <div>Email: {store.email}</div>}
					</div>
				</div>
			</div>

			{/* 2. Centered underlined title */}
			<div style={{ textAlign: "center", margin: "6px 0 10px 0" }}>
				<span style={{ fontSize: 14, fontWeight: 700, color: "#0f172a", textDecoration: "underline", textUnderlineOffset: 3, letterSpacing: "0.4px" }}>
					Invoice
				</span>
			</div>

			{/* 3. Customer box (left) + invoice meta box (right) */}
			<div style={{ display: "flex", justifyContent: "space-between", alignItems: "stretch", gap: 8, width: "100%", marginBottom: 9 }}>
				<div style={{ flex: 1.15, border: BOX_BORDER, padding: "4px 10px", fontSize: 10.5, lineHeight: 1.25 }}>
					<table style={{ width: "100%", borderCollapse: "collapse" }}>
						<tbody>
							<InfoRow label="Customer Name" value={inv.customerName || "Customer"} labelWidth={96} />
							{inv.customerAddress && <InfoRow label="Address" value={inv.customerAddress} />}
							<InfoRow label="Phone No." value={inv.customerPhone || "N/A"} valueStyle={{ fontFamily: "monospace" }} />
							{inv.customerEmail && <InfoRow label="Email" value={inv.customerEmail} />}
						</tbody>
					</table>
				</div>

				<div style={{ flex: 1, border: BOX_BORDER, padding: "4px 10px", fontSize: 10.5, lineHeight: 1.25 }}>
					<table style={{ width: "100%", borderCollapse: "collapse" }}>
						<tbody>
							<InfoRow label="Pay Mode" value={payMode} labelWidth={84} />
							<InfoRow label="Invoice No" value={`#${inv.invoiceNo}`} valueStyle={{ fontFamily: "monospace" }} />
							<InfoRow
								label="Invoice Date"
								value={(inv.date ? moment(inv.date) : moment()).format("DD-MMM-YYYY").toUpperCase()}
								valueStyle={{ fontFamily: "monospace" }}
							/>
							{inv.paymentStatus && (
								<InfoRow
									label="Payment"
									value={
										<span
											style={{
												display: "inline-block",
												fontWeight: 700,
												fontSize: 9,
												letterSpacing: "0.5px",
												color: badge.color,
												backgroundColor: badge.bg,
												border: `1px solid ${badge.border}`,
												borderRadius: 4,
												padding: "0 7px",
												lineHeight: 1.4,
												textTransform: "uppercase",
											}}
										>
											{inv.paymentStatus}
										</span>
									}
								/>
							)}
							{inv.courierName && (
								<InfoRow
									label="Courier"
									value={`${inv.courierName}${inv.trackingId ? ` (${inv.trackingId})` : ""}`}
								/>
							)}
						</tbody>
					</table>
				</div>
			</div>

			{/* 4. Full-grid items table with total row */}
			<div style={{ width: "100%", marginBottom: 8 }}>
				<table style={{ width: "100%", borderCollapse: "collapse", fontSize: 10.5 }}>
					<thead>
						<tr style={{ backgroundColor: "#f8fafc", color: "#000" }}>
							<th style={th({ textAlign: "center", width: 42 })}>SL</th>
							<th style={th({ textAlign: "left", padding: "5px 8px", whiteSpace: "normal" })}>Product Name</th>
							<th style={th({ textAlign: "center", width: 60 })}>Size</th>
							<th style={th({ textAlign: "center", width: 48 })}>Qty</th>
							<th style={th({ textAlign: "right", width: 80 })}>Unit Price</th>
							<th style={th({ textAlign: "right", width: 90, padding: "5px 8px" })}>Amount</th>
						</tr>
					</thead>
					<tbody>
						{inv.items.length > 0 ? (
							inv.items.map((item, idx) => (
								<tr key={item.id ?? idx}>
									<td style={td({ textAlign: "center", fontVariantNumeric: "tabular-nums" })}>{idx + 1}</td>
									<td style={td({ textAlign: "left", padding: "4px 8px" })}>{item.productName}</td>
									<td style={td({ textAlign: "center" })}>{item.size || "-"}</td>
									<td style={td({ textAlign: "center", fontVariantNumeric: "tabular-nums" })}>{item.quantity}</td>
									<td style={td({ textAlign: "right", ...mono })}>{formatMoney(item.price)}</td>
									<td style={td({ textAlign: "right", padding: "4px 8px", fontWeight: 500, ...mono })}>{formatMoney(item.total)}</td>
								</tr>
							))
						) : (
							<tr>
								<td colSpan={6} style={td({ padding: "12px 8px", textAlign: "center", color: "#475569" })}>
									No items recorded
								</td>
							</tr>
						)}
						<tr style={{ fontWeight: 500 }}>
							<td colSpan={3} style={td({ padding: "5px 10px", textAlign: "right" })}>Total:</td>
							<td style={td({ padding: "5px 6px", textAlign: "center", fontVariantNumeric: "tabular-nums" })}>{totalQty}</td>
							<td style={td({ padding: "5px 6px" })} />
							<td style={td({ padding: "5px 8px", textAlign: "right", ...mono })}>{formatMoney(inv.subtotal)}</td>
						</tr>
					</tbody>
				</table>
			</div>

			{/* 5. Amount in words + notes (left), totals breakdown (right) */}
			<div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, width: "100%", marginBottom: 10 }}>
				<div style={{ flex: 1, fontSize: 10.5 }}>
					<div style={{ marginBottom: 6 }}>
						<span style={{ fontWeight: 600 }}>In Word : </span>
						<span style={{ fontWeight: 500 }}>{words}</span>
					</div>
					{inv.couponCode && (
						<div style={{ fontSize: 10, marginBottom: 5 }}>Coupon Applied: {inv.couponCode}</div>
					)}
					{inv.notes && (
						<div style={{ fontSize: 10, border: "1px solid #cbd5e1", backgroundColor: "#f8fafc", padding: "5px 8px", marginTop: 4 }}>
							<span style={{ fontWeight: 600 }}>Note: </span>
							<span>{inv.notes}</span>
						</div>
					)}
				</div>

				<div style={{ width: 290, flexShrink: 0, fontSize: 10.5 }}>
					<table style={{ width: "100%", borderCollapse: "collapse" }}>
						<tbody>
							<TotalRow label="Net Amount" value={formatMoney(inv.subtotal)} />
							{inv.discount > 0 && <TotalRow label="Discount" value={`-${formatMoney(inv.discount)}`} />}
							{inv.deliveryCharge > 0 && <TotalRow label="Delivery Charge" value={`+${formatMoney(inv.deliveryCharge)}`} />}
							<TotalRow label="Net Payable Amount [Tk.]" value={formatMoney(inv.grandTotal)} style={{ fontWeight: 600, fontSize: 11, color: "#000" }} />
							<TotalRow label="Paid Amount" value={formatMoney(inv.paidAmount)} />
							{inv.dueAmount > 0 && (
								<TotalRow label="Outstanding" value={formatMoney(inv.dueAmount)} style={{ color: "#b91c1c", fontWeight: 500 }} />
							)}
						</tbody>
					</table>
				</div>
			</div>

			{/* 6. Signatures anchored to the bottom of the page */}
			<div style={{ marginTop: "auto", paddingTop: 32, width: "100%" }}>
				<div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", width: "100%", paddingTop: 8 }}>
					{["Customer Signature", "Authorized Signature"].map((label) => (
						<div
							key={label}
							style={{ width: 170, borderTop: BOX_BORDER, textAlign: "center", paddingTop: 4, fontSize: 10.5, fontWeight: 500, color: "#334155" }}
						>
							{label}
						</div>
					))}
				</div>
			</div>
		</div>
	);
});

OrderInvoiceDocument.displayName = "OrderInvoiceDocument";
