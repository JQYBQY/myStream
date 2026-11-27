import { AnimatedCard } from "@unom/ui/card";
import Heading from "@unom/ui/section/heading";
import AnimatedText from "@unom/ui/text";
import Section from "@/components/Section";
import type { Project } from "@/lib/cms";
import { m } from "@/paraglide/messages";

// Bare hostname for the card's call-to-action (e.g. "punktfunk.unom.io").
// `url` is admin-controlled and required, but guard anyway so a malformed
// value can't crash SSR.
function hostOf(url: string): string {
	try {
		return new URL(url).host;
	} catch {
		return url;
	}
}

function ProjectCard({ project }: { project: Project }) {
	const logo = typeof project.logo === "object" ? project.logo : null;

	return (
		<AnimatedCard interactive colorVariant="accent" className="relative">
			{/* Full-card click target — overlay keeps the card a motion node. */}
			<a
				href={project.url}
				target="_blank"
				rel="noopener noreferrer"
				className="absolute inset-0 z-10 rounded-card no-underline hover:no-underline"
			>
				<span className="sr-only">{project.name}</span>
			</a>
			{logo?.url ? (
				<img
					src={logo.url}
					alt={logo.alt ?? project.name}
					className="mb-4 h-10 w-auto object-contain"
				/>
			) : (
				<AnimatedText
					tag="span"
					className="mb-4 block font-display text-2xl font-semibold tracking-tight text-main"
				>
					{project.name}
				</AnimatedText>
			)}
			{project.tagline && (
				<AnimatedText tag="p" color="secondary" className="mb-0">
					{project.tagline}
				</AnimatedText>
			)}
			<AnimatedText
				tag="span"
				className="mt-4 block text-sm text-brand-light"
			>
				{hostOf(project.url)} →
			</AnimatedText>
		</AnimatedCard>
	);
}

export default function Projects({ projects }: { projects: Project[] }) {
	if (projects.length === 0) return null;

	return (
		<Section name="projects">
			<Heading subtitle={m.projects_intro()}>{m.projects_heading()}</Heading>
			<div className="grid gap-6 sm:grid-cols-2">
				{projects.map((project) => (
					<ProjectCard key={project.id} project={project} />
				))}
			</div>
		</Section>
	);
}
