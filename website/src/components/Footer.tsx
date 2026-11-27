import { getRouteApi } from "@tanstack/react-router";
import type { NavigationLink, NavigationSection } from "@/lib/cms";
import { m } from "@/paraglide/messages";
import { localizeHref } from "@/paraglide/runtime";
import Section from "./Section";

const rootApi = getRouteApi("__root__");

// Site-relative links keep the visitor's language; others stay as written.
const resolveHref = (to: string) =>
	to.startsWith("/") && !to.startsWith("//") ? localizeHref(to) : to;

// Once the terms page exists, its link joins the group holding the privacy
// link, unless the CMS footer lists it already.
function withTerms(entries: NavigationLink[], hasTerms: boolean) {
	const targets = entries.map((item) => item.to);
	if (
		!hasTerms ||
		!targets.includes("/legal/privacy") ||
		targets.includes("/legal/terms")
	)
		return entries;
	const terms: NavigationLink = {
		id: "legal-terms",
		label: m.legal_terms(),
		to: "/legal/terms",
		blockType: "NavigationLink",
	};
	return [...entries, terms];
}

export default function Footer() {
	const { footer, hasTerms } = rootApi.useLoaderData();
	const sections: NavigationSection[] = footer?.sections ?? [];
	const tagline = footer?.tagline?.trim();

	return (
		<footer className="bg-neutral-accent">
			<Section>
				<div className="flex flex-row flex-wrap gap-12 w-full pb-8">
					{sections.map((group, gi) => (
						<div key={group.id ?? gi}>
							{group.title && <h3 className="mb-2">{group.title}</h3>}
							<div className="flex flex-col">
								{withTerms(group.entries ?? [], hasTerms).map((item, i) => (
									<a
										key={item.id ?? `${item.to}-${i}`}
										href={resolveHref(item.to)}
									>
										{item.label}
									</a>
								))}
							</div>
						</div>
					))}
					{tagline && (
						<div className="ml-auto mr-0 self-end">
							<div className="flex flex-col">
								<p>{tagline}</p>
							</div>
						</div>
					)}
				</div>
			</Section>
		</footer>
	);
}
