import { Link } from "@tanstack/react-router";
import { AnimatedButton } from "@unom/ui/button";
import Heading from "@unom/ui/section/heading";
import PostCard from "@/components/PostCard";
import Section from "@/components/Section";
import type { Post } from "@/lib/cms";
import { m } from "@/paraglide/messages";

export default function LatestPosts({ posts }: { posts: Post[] }) {
	if (posts.length === 0) return null;

	return (
		<Section name="latest-posts">
			<Heading>{m.blog_latest_heading()}</Heading>
			<div className="grid gap-6 md:grid-cols-2">
				{posts.map((post) => (
					<PostCard key={post.id} post={post} />
				))}
			</div>
			<div className="mt-8">
				<AnimatedButton asChild variant="secondary" size="sm">
					<Link to="/blog">{m.blog_all()} →</Link>
				</AnimatedButton>
			</div>
		</Section>
	);
}
