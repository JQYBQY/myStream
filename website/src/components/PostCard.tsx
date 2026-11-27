import { Link } from "@tanstack/react-router";
import { AnimatedCard } from "@unom/ui/card";
import AnimatedText from "@unom/ui/text";
import type { Post } from "@/lib/cms";
import { getLocale } from "@/paraglide/runtime";

export default function PostCard({ post }: { post: Post }) {
	const locale = getLocale();
	const dateFmt = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "de-DE", {
		day: "2-digit",
		month: "long",
		year: "numeric",
	});

	return (
		<AnimatedCard interactive colorVariant="accent" className="relative">
			{/* Full-card click target — kept as an overlay so the card stays a
			    motion node (asChild would disable its animation). */}
			<Link
				to="/blog/$slug"
				params={{ slug: post.slug }}
				aria-label={post.title}
				className="absolute inset-0 z-10 rounded-card no-underline hover:no-underline"
			/>
			<time
				dateTime={post.createdAt}
				className="mb-3 block text-sm text-secondary"
			>
				{dateFmt.format(new Date(post.createdAt))}
			</time>
			<AnimatedText tag="h3" className="mb-2">
				{post.title}
			</AnimatedText>
			<AnimatedText tag="p" color="secondary" className="mb-0">
				{post.summary}
			</AnimatedText>
		</AnimatedCard>
	);
}
