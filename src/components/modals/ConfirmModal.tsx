import type { ReactNode } from "react";
import { FiAlertTriangle, FiCheckCircle } from "react-icons/fi";

interface ConfirmModalProps {
	isOpen: boolean;
	title: string;
	message: ReactNode;
	confirmLabel: string;
	/** "danger" for irreversible or money-moving actions, "primary" otherwise. */
	tone?: "danger" | "primary";
	loading?: boolean;
	/** Disables confirm, e.g. until a required field below is filled. */
	confirmDisabled?: boolean;
	onConfirm: () => void;
	onClose: () => void;
	/** Optional extra content, e.g. an input the action needs. */
	children?: ReactNode;
}

/** A confirmation step for actions that change access, money or stock. */
const ConfirmModal = ({
	isOpen,
	title,
	message,
	confirmLabel,
	tone = "primary",
	loading = false,
	confirmDisabled = false,
	onConfirm,
	onClose,
	children,
}: ConfirmModalProps) => {
	if (!isOpen) return null;
	const danger = tone === "danger";
	return (
		<div className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-xs z-[9999] p-2">
			<div
				className="bg-[var(--ui-surface)] text-[var(--ui-text)] border border-[var(--ui-border)] rounded-xl shadow-2xl w-full max-w-[440px] p-6 sm:p-7"
				role="dialog"
				aria-modal="true"
				aria-labelledby="confirm-modal-title"
			>
				<div className="flex flex-col items-center text-center">
					<div
						className={`p-3 rounded-full border ${
							danger ? "bg-red-500/10 border-red-500/20 text-red-500" : "bg-[var(--primary-color)]/10 border-[var(--primary-color)]/20 text-[var(--primary-color)]"
						}`}
					>
						{danger ? <FiAlertTriangle className="text-2xl" /> : <FiCheckCircle className="text-2xl" />}
					</div>
					<h2 id="confirm-modal-title" className="text-base font-bold mt-3">
						{title}
					</h2>
					<div className="text-sm text-[var(--ui-text-muted)] mt-1">{message}</div>
				</div>
				{children && <div className="mt-4">{children}</div>}
				<div className="flex justify-center gap-3 mt-6">
					<button
						type="button"
						onClick={onClose}
						disabled={loading}
						className="px-4 py-2 text-sm bg-[var(--ui-surface-muted)] border border-[var(--ui-border)] rounded-md cursor-pointer hover:bg-[var(--ui-surface-sunken)] transition disabled:opacity-50"
					>
						Cancel
					</button>
					<button
						type="button"
						onClick={onConfirm}
						disabled={loading || confirmDisabled}
						className={`px-4 py-2 text-sm text-white rounded-md cursor-pointer transition font-semibold disabled:opacity-50 disabled:cursor-not-allowed ${
							danger ? "bg-red-600 hover:bg-red-700" : "bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)]"
						}`}
					>
						{loading ? "Working..." : confirmLabel}
					</button>
				</div>
			</div>
		</div>
	);
};

export default ConfirmModal;
