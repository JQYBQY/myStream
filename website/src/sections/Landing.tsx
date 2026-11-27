import AnimatedText from "@unom/ui/text";
import { motion } from "motion/react";
import bgDark from "@/assets/unom_Logo_5_Dark.webp";
import LogoQuadBG from "@/components/LogoQuadBG";
import Section from "@/components/Section";
import { m } from "@/paraglide/messages";

// Inherits the Section's "enter" state when the hero scrolls into view.
const logoVariants = {
	from: { opacity: 0, y: 16 },
	enter: { opacity: 1, y: 0 },
};

export default function Landing() {
	return (
		<Section
			name="hero"
			padding={false}
			maxWidth={false}
			height="90vh"
			className="relative overflow-hidden"
		>
			<img
				className="absolute inset-0 h-full w-full object-cover"
				src={bgDark}
				width={3840}
				height={2160}
				alt="Ein 3D Rendering des unom Logos"
			/>
			<div className="absolute inset-0 bg-gradient-to-b from-neutral/0 via-neutral/0 to-neutral/80" />

			<div className="relative h-full flex flex-col items-center justify-center gap-10 px-section-main-x text-center">
				<motion.div variants={logoVariants} className="w-[180px] md:w-[220px]">
					<LogoQuadBG />
				</motion.div>
				<AnimatedText
					tag="p"
					className="max-w-md text-lg md:text-xl text-main/90"
				>
					{m.site_tagline()}
				</AnimatedText>
			</div>

			<div
				aria-hidden
				className="absolute bottom-6 left-1/2 -translate-x-1/2 text-secondary/60 text-sm tracking-wide"
			>
				↓
			</div>
		</Section>
	);
}
