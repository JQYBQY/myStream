import { createFileRoute, notFound } from "@tanstack/react-router";
import LegalPage, { legalHead } from "@/components/LegalPage";
import { findLegalPage } from "@/lib/cms";

export const Route = createFileRoute("/legal/imprint")({
	loader: async () => {
		const found = await findLegalPage("legal/imprint");
		if (!found) throw notFound();
		return found;
	},
	component: ImprintPage,
	head: ({ loaderData }) => legalHead(loaderData?.page),
});

function ImprintPage() {
	return <LegalPage {...Route.useLoaderData()} />;
}
