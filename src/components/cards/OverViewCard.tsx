const colors = {
	primary: "var(--primary-color)",
	cyan: "#00cfe8",
	navy: "var(--secondary-color)",
	green: "#28c76f",
};

const salesColors = {
	primary: "#9333bd",
	cyan: "#733ee0",
	navy: "#4f52ce",
	green: "#236bc2",
} satisfies Record<keyof typeof colors, string>;

interface OverViewCardProps {
	title: string;
	subTitle: string;
	tone: keyof typeof colors;
	variant?: "store" | "sales";
	children: React.ReactNode;
}

const OverViewCard = ({
	title,
	subTitle,
	tone,
	variant = "store",
	children,
}: OverViewCardProps) => {
	const sales = variant === "sales";
	const color = colors[tone];
	const accent = tone === "navy" ? "var(--secondary-color-light)" : color;

	return (
		<div
			style={{
				backgroundColor: sales ? salesColors[tone] : color,
				backgroundImage: sales
					? "linear-gradient(110deg, rgb(18 28 56 / 24%), transparent 85%)"
					: undefined,
			}}
			className={`@container grid content-center overflow-hidden px-4 2xl:px-5 rounded-lg text-white shadow-xs transition-all duration-300 hover:shadow-md hover:-translate-y-0.5 ${
				sales ? "py-2" : "py-3.5 sm:py-4 2xl:py-6"
			}`}
		>
			<div className={`flex items-center justify-between gap-2 ${sales ? "@max-[190px]:relative @max-[190px]:min-h-12" : ""}`}>
				<div className="relative z-10 min-w-0">
					<p className={sales
						? "@max-[190px]:pr-9 text-[clamp(1.0625rem,10cqw,1.875rem)] leading-tight font-extrabold tracking-tight tabular-nums [overflow-wrap:anywhere]"
						: "text-xl sm:text-2xl 2xl:text-[26px] font-bold tracking-tight truncate"
					}>
						{title}
					</p>
					<p className={sales
						? "mt-1 text-xs sm:text-[13px] 2xl:text-sm font-semibold text-slate-200"
						: "text-xs sm:text-[13px] 2xl:text-sm font-medium opacity-90 truncate"
					}>
						{subTitle}
					</p>
				</div>
				<div
					aria-hidden="true"
					style={sales ? {
						color: `color-mix(in srgb, ${accent} 75%, white)`,
						boxShadow: "0 0 0 14px #ffffff08, 0 0 0 30px #ffffff06, 0 0 0 48px #ffffff04",
					} : undefined}
					className={sales
						? "@max-[190px]:absolute @max-[190px]:right-0 @max-[190px]:-top-1 grid size-[clamp(2rem,18cqw,3.5rem)] shrink-0 place-items-center rounded-full bg-white/10 ring-1 ring-inset ring-white/15 text-[clamp(1.125rem,9cqw,1.75rem)]"
						: "text-3xl sm:text-4xl 2xl:text-5xl opacity-85 hover:opacity-100 hover:scale-105 transition-all ease-in duration-300 shrink-0"
					}
				>
					{children}
				</div>
			</div>
		</div>
	);
};

export default OverViewCard;
