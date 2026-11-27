import UnomSection from "@unom/ui/section";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Thin wrapper over @unom/ui's Section so every section on the site doubles as
// an in-view animation orchestrator: its descendants' Animated* components fade
// in, staggered, when the section scrolls into view. Keeps the site's own
// section padding/width tokens and the previous call-site API.
type Props = {
	children: ReactNode;
	className?: string;
	padding?: boolean;
	maxWidth?: boolean;
	name?: string;
	height?: string;
};

export default function Section({
	children,
	className,
	padding = true,
	maxWidth = true,
	name,
	height,
}: Props) {
	return (
		<UnomSection
			name={name}
			maxWidth={maxWidth}
			noPadding
			height={height ?? "fit-content"}
			className={cn(
				padding && "px-section-main-x py-section-main-y",
				className,
			)}
		>
			{children}
		</UnomSection>
	);
}
