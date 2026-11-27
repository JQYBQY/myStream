import { createFileRoute } from "@tanstack/react-router";
import ContactForm from "@/components/ContactForm";
import Section from "@/components/Section";
import { contactSetup } from "@/lib/contact";
import { m } from "@/paraglide/messages";

const EMAIL = "enrico.buehler@unom.io";

export const Route = createFileRoute("/contact")({
	loader: () => contactSetup(),
	component: ContactPage,
	head: () => ({
		meta: [
			{ title: `${m.site_name()} - ${m.contact_title()}` },
			{ name: "description", content: m.contact_meta_description() },
		],
	}),
});

function ContactPage() {
	const { siteKey } = Route.useLoaderData();

	return (
		<Section className="pt-height-header">
			<h1>{m.contact_title()}</h1>
			{siteKey ? (
				<ContactForm siteKey={siteKey} />
			) : (
				<p className="mt-6">
					{m.contact_off()} <a href={`mailto:${EMAIL}`}>{EMAIL}</a>.
				</p>
			)}
		</Section>
	);
}
