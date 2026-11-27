import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Plugin } from "vite";

export type ChangeFreq =
	| "always"
	| "hourly"
	| "daily"
	| "weekly"
	| "monthly"
	| "yearly"
	| "never";

export interface SitemapEntry {
	/** Path beginning with `/`, or `""` for the site root. */
	path: string;
	lastmod?: string | Date;
	changefreq?: ChangeFreq;
	priority?: number;
}

export interface RobotsOptions {
	/** Paths to disallow for `User-agent: *`. */
	disallow?: string[];
	/** Paths to explicitly allow. */
	allow?: string[];
	/** Extra raw lines appended before the `Sitemap:` reference. */
	extraLines?: string[];
	/** Override the User-agent value. Defaults to `*`. */
	userAgent?: string;
}

export interface SitemapPluginOptions {
	/** Canonical site origin, e.g. `https://example.com` (no trailing slash). */
	siteUrl: string;
	/** Paths to include. Strings are treated as `{ path }`. Use `""` for the home page. */
	routes: ReadonlyArray<string | SitemapEntry>;
	/**
	 * Locales for hreflang alternates. When set, each route is emitted once per locale
	 * under `/{locale}{path}` and `<xhtml:link rel="alternate">` tags are added.
	 */
	locales?: ReadonlyArray<string>;
	/** Locale used for the `x-default` hreflang entry. Defaults to the first locale. */
	defaultLocale?: string;
	/**
	 * Customize how a `(locale, path)` pair becomes a URL.
	 * Defaults to `${siteUrl}/${locale}${path || "/"}`.
	 */
	formatUrl?: (locale: string | undefined, path: string) => string;
	/** Default lastmod for entries that don't specify one. Defaults to build time. */
	lastmod?: string | Date;
	/** Output directory for `sitemap.xml` / `robots.txt`. Defaults to `"public"`. */
	outDir?: string;
	/** Filename for the sitemap. Defaults to `"sitemap.xml"`. */
	sitemapFilename?: string;
	/** Filename for robots.txt. Defaults to `"robots.txt"`. */
	robotsFilename?: string;
	/** Set to `false` to skip robots.txt generation. */
	robots?: RobotsOptions | false;
	/** Plugin name. Defaults to `"vite-sitemap-plugin"`. */
	name?: string;
}

function escapeXml(value: string) {
	return value.replace(/[<>&'"]/g, (c) => {
		switch (c) {
			case "<":
				return "&lt;";
			case ">":
				return "&gt;";
			case "&":
				return "&amp;";
			case "'":
				return "&apos;";
			default:
				return "&quot;";
		}
	});
}

function toIso(value: string | Date) {
	return value instanceof Date ? value.toISOString() : value;
}

function normalizeEntry(entry: string | SitemapEntry): SitemapEntry {
	return typeof entry === "string" ? { path: entry } : entry;
}

function defaultFormatUrl(
	siteUrl: string,
	locale: string | undefined,
	path: string,
) {
	const localePart = locale ? `/${locale}` : "";
	if (path === "") return `${siteUrl}${localePart}/`;
	return `${siteUrl}${localePart}${path}`;
}

function buildSitemap(options: SitemapPluginOptions) {
	const {
		siteUrl,
		routes,
		locales,
		defaultLocale,
		formatUrl,
		lastmod: defaultLastmod,
	} = options;
	const fallbackLastmod = toIso(defaultLastmod ?? new Date());
	const format = formatUrl
		? (locale: string | undefined, path: string) => formatUrl(locale, path)
		: (locale: string | undefined, path: string) =>
				defaultFormatUrl(siteUrl, locale, path);
	const xDefaultLocale = defaultLocale ?? locales?.[0];

	const alternatesFor = (path: string) => {
		if (!locales || locales.length === 0) return "";
		const lines = locales.map(
			(l) =>
				`    <xhtml:link rel="alternate" hreflang="${l}" href="${escapeXml(format(l, path))}"/>`,
		);
		if (xDefaultLocale) {
			lines.push(
				`    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(format(xDefaultLocale, path))}"/>`,
			);
		}
		return `\n${lines.join("\n")}`;
	};

	const renderUrl = (loc: string, entry: SitemapEntry, alternates: string) => {
		const parts = [`    <loc>${escapeXml(loc)}</loc>`];
		if (alternates) parts.push(alternates.slice(1));
		const lm = entry.lastmod ? toIso(entry.lastmod) : fallbackLastmod;
		parts.push(`    <lastmod>${lm}</lastmod>`);
		if (entry.changefreq)
			parts.push(`    <changefreq>${entry.changefreq}</changefreq>`);
		if (entry.priority !== undefined)
			parts.push(`    <priority>${entry.priority}</priority>`);
		return `  <url>\n${parts.join("\n")}\n  </url>`;
	};

	const urls = routes.flatMap((raw) => {
		const entry = normalizeEntry(raw);
		const alternates = alternatesFor(entry.path);
		if (locales && locales.length > 0) {
			return locales.map((locale) =>
				renderUrl(format(locale, entry.path), entry, alternates),
			);
		}
		return [renderUrl(format(undefined, entry.path), entry, "")];
	});

	return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

function buildRobots(
	siteUrl: string,
	sitemapFilename: string,
	robots: RobotsOptions,
) {
	const lines: string[] = ["# https://www.robotstxt.org/robotstxt.html"];
	lines.push(`User-agent: ${robots.userAgent ?? "*"}`);
	for (const allow of robots.allow ?? []) lines.push(`Allow: ${allow}`);
	for (const disallow of robots.disallow ?? [])
		lines.push(`Disallow: ${disallow}`);
	if (robots.extraLines?.length) lines.push(...robots.extraLines);
	lines.push("", `Sitemap: ${siteUrl}/${sitemapFilename}`, "");
	return lines.join("\n");
}

export function sitemapPlugin(options: SitemapPluginOptions): Plugin {
	if (!options.siteUrl) {
		throw new Error("[vite-sitemap-plugin] `siteUrl` is required.");
	}
	const siteUrl = options.siteUrl.replace(/\/+$/, "");
	const outDir = options.outDir ?? "public";
	const sitemapFilename = options.sitemapFilename ?? "sitemap.xml";
	const robotsFilename = options.robotsFilename ?? "robots.txt";
	const resolved: SitemapPluginOptions = { ...options, siteUrl };

	return {
		name: options.name ?? "vite-sitemap-plugin",
		buildStart() {
			const dir = resolve(process.cwd(), outDir);
			mkdirSync(dir, { recursive: true });
			writeFileSync(resolve(dir, sitemapFilename), buildSitemap(resolved));
			if (options.robots !== false) {
				writeFileSync(
					resolve(dir, robotsFilename),
					buildRobots(siteUrl, sitemapFilename, options.robots ?? {}),
				);
			}
		},
	};
}
