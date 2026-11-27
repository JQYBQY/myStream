import { createFileRoute } from "@tanstack/react-router";
import { findPosts, findProjects } from "@/lib/cms";
import { m } from "@/paraglide/messages";
import Landing from "@/sections/Landing";
import LatestPosts from "@/sections/LatestPosts";
import Projects from "@/sections/Projects";

export const Route = createFileRoute("/")({
	loader: async () => {
		// Soft-fail each query independently so the hero still renders even if
		// the CMS hiccups on one of them.
		const [posts, projects] = await Promise.all([
			findPosts(undefined, 2)
				.then((r) => r.docs)
				.catch(() => []),
			findProjects(undefined)
				.then((r) => r.docs)
				.catch(() => []),
		]);
		return { posts, projects };
	},
	component: HomePage,
	head: () => ({
		meta: [{ title: m.home_title() }],
	}),
});

function HomePage() {
	const { posts, projects } = Route.useLoaderData();
	return (
		<>
			<Landing />
			<Projects projects={projects} />
			<LatestPosts posts={posts} />
		</>
	);
}
