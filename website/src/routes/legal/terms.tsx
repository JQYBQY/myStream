import { createFileRoute, notFound } from "@tanstack/react-router";
import LegalPage, { legalHead } from "@/components/LegalPage";
import { findLegalPage } from "@/lib/cms";

export const Route = createFileRoute("/legal/terms")({
	loader: async () => {
		const found = await findLegalPage("legal/terms");
		if (!found) throw notFound();
		return found;
	},
	component: TermsPage,
	head: ({ loaderData }) => legalHead(loaderData?.page),
});

function TermsPage() {
	return <LegalPage {...Route.useLoaderData()} />;
}
