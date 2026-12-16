const colors = {
	denim: "#385698",
	petrol: "#077994",
	indigo: "#5150aa",
	teal: "#07837c",
	primary: "var(--primary-color)",
	cyan: "#00cfe8",
	navy: "var(--secondary-color)",
	green: "#28c76f",
};

interface OverViewCardProps {
	title: string;
	subTitle: string;
	tone: keyof typeof colors;
	children: React.ReactNode;
}

const OverViewCard = ({ title, subTitle, tone, children }: OverViewCardProps) => (
	<div
		style={{ backgroundColor: colors[tone] }}
		className="@container grid content-center px-4 py-3 sm:py-3.5 2xl:px-5 2xl:py-5.5 rounded-lg text-white shadow-xs transition-all duration-300 hover:shadow-md hover:-translate-y-0.5"
	>
		<div className="relative flex items-center justify-between gap-2">
			<div className="min-w-0">
				<p className="text-xl sm:text-2xl 2xl:text-[26px] font-bold tracking-tight [overflow-wrap:anywhere] @max-[210px]:pr-8 @max-[210px]:text-[clamp(1rem,10cqw,1.375rem)]">
					{title}
				</p>
				<p className="text-xs sm:text-[13px] 2xl:text-sm font-medium opacity-90">
					{subTitle}
				</p>
			</div>
			<div
				aria-hidden="true"
				className="shrink-0 text-3xl sm:text-4xl 2xl:text-5xl opacity-85 hover:opacity-100 hover:scale-105 transition-all duration-300 @max-[210px]:absolute @max-[210px]:top-0 @max-[210px]:right-0 @max-[210px]:text-2xl"
			>
				{children}
			</div>
		</div>
	</div>
);

export default OverViewCard;
