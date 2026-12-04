import { useEffect, useRef } from "react";

/** Calls `onEscape` when the Escape key is pressed while `active` is true (e.g. to close an open modal). */
export const useEscapeKey = (onEscape: () => void, active = true) => {
	const handlerRef = useRef(onEscape);
	handlerRef.current = onEscape;

	useEffect(() => {
		if (!active) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") handlerRef.current();
		};
		document.addEventListener("keydown", onKeyDown);
		return () => document.removeEventListener("keydown", onKeyDown);
	}, [active]);
};
