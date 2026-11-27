import type { Page } from "@/lib/cms";
import { m } from "@/paraglide/messages";
import RichText from "./RichText";
import Section from "./Section";

type Props = { page: Page; fallback: boolean };

// `fallback` is the German page under a non-German URL: one line says so, and
// the text is marked German for screen readers and translators.
export default function LegalPage({ page, fallback }: Props) {
	return (
		<Section className="pt-height-header">
			{fallback && <p className="text-secondary mb-6">{m.legal_fallback()}</p>}
			<article className="markdown" lang={fallback ? "de" : undefined}>
				{page.blocks?.map((block, i) =>
					block.blockType === "RichText" ? (
						<RichText key={block.id ?? i} data={block.body} />
					) : null,
				)}
			</article>
		</Section>
	);
}

export function legalHead(page: Page | undefined) {
	return {
		meta: [
			{ title: `unom - ${page?.meta?.title ?? page?.title}` },
			...(page?.description
				? [{ name: "description", content: page.description }]
				: []),
		],
	};
}
