// Typed PayloadCMS client. The unom site reuses the shared unom CMS (one
// Payload, one tenant per project). Every query is scoped to this project's
// tenant via `tenant.slug`; header/footer are per-tenant collections (not
// globals). Same pattern as punktfunk/played/plaza.

import { PayloadSDK } from "@payloadcms/sdk";
import type {
	Config,
	Footer,
	Header,
	Page,
	Post,
} from "@unom/cms/payload-types";
import { getLocale, type Locale } from "@/paraglide/runtime";

const CMS_URL = "https://cms.unom.io";

// This project's tenant in the shared CMS.
const TENANT = "unom";

export const cmsClient = new PayloadSDK<Config>({
	baseURL: `${CMS_URL}/api`,
});

// Scopes a query to this tenant. `tenant.slug` filters on the related tenant
// doc added by the multi-tenant plugin.
const byTenant = { "tenant.slug": { equals: TENANT } };

// The CMS only stores content for the locales declared in its localization
// config; getLocale() on the website can return any locale paraglide knows
// about. Narrow to the set the CMS supports.
function cmsLocale(locale?: Locale): "de" | "en" {
	const l = locale ?? getLocale();
	return l === "en" ? "en" : "de";
}

// A page as written in `locale`, or null when it has no title there. Filtering
// on the title skips the CMS's German fallback for an untranslated page.
async function findPageBySlug(
	slug: string,
	locale: "de" | "en",
): Promise<Page | null> {
	const res = await cmsClient.find({
		collection: "pages",
		where: {
			and: [{ slug: { equals: slug } }, { title: { exists: true } }, byTenant],
		},
		limit: 1,
		locale,
		depth: 1,
	});
	return res.docs[0] ?? null;
}

// A legal page in the visitor's language. Without a translation it is the
// German page, flagged `fallback` so the page can say so.
export async function findLegalPage(
	slug: string,
	locale?: Locale,
): Promise<{ page: Page; fallback: boolean } | null> {
	const wanted = cmsLocale(locale);
	const page = await findPageBySlug(slug, wanted);
	if (page) return { page, fallback: false };
	if (wanted === "de") return null;
	const german = await findPageBySlug(slug, "de");
	return german && { page: german, fallback: true };
}

export async function hasPage(slug: string): Promise<boolean> {
	const res = await cmsClient.find({
		collection: "pages",
		where: { and: [{ slug: { equals: slug } }, byTenant] },
		limit: 1,
		depth: 0,
		select: { slug: true },
	});
	return res.totalDocs > 0;
}

export async function findPosts(locale?: Locale, limit = 50) {
	return cmsClient.find({
		collection: "posts",
		where: byTenant,
		limit,
		sort: "-createdAt",
		locale: cmsLocale(locale),
	});
}

export async function findPostBySlug(
	slug: string,
	locale?: Locale,
): Promise<Post | null> {
	const res = await cmsClient.find({
		collection: "posts",
		where: { and: [{ slug: { equals: slug } }, byTenant] },
		limit: 1,
		locale: cmsLocale(locale),
		depth: 1,
	});
	return res.docs[0] ?? null;
}

// Projects owned by this tenant — surfaced on the landing page. depth:1 so the
// `logo` upload comes back populated as a Media doc (with its `url`).
export async function findProjects(locale?: Locale, limit = 50) {
	return cmsClient.find({
		collection: "projects",
		where: byTenant,
		limit,
		sort: "createdAt",
		locale: cmsLocale(locale),
		depth: 1,
	});
}

export async function findFooter(locale?: Locale): Promise<Footer | null> {
	const res = await cmsClient.find({
		collection: "footers",
		where: byTenant,
		limit: 1,
		locale: cmsLocale(locale),
		depth: 1,
	});
	return res.docs[0] ?? null;
}

export async function findHeader(locale?: Locale): Promise<Header | null> {
	const res = await cmsClient.find({
		collection: "headers",
		where: byTenant,
		limit: 1,
		locale: cmsLocale(locale),
		depth: 1,
	});
	return res.docs[0] ?? null;
}

export type {
	Footer,
	Header,
	Page,
	Post,
	Project,
} from "@unom/cms/payload-types";

// Lexical content shape lives inside Payload's serialized editor state.
// Pull a few aliases out for the renderer + block typing.
type PageBlocks = NonNullable<Page["blocks"]>;
export type RichTextBlock = Extract<
	PageBlocks[number],
	{ blockType: "RichText" }
>;
export type LexRoot = RichTextBlock["body"];
export type LexNode = LexRoot["root"]["children"][number];

type FooterSections = NonNullable<Footer["sections"]>;
export type NavigationSection = FooterSections[number];
export type NavigationLink = NonNullable<NavigationSection["entries"]>[number];
