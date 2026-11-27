// Minimal Lexical → React renderer for the node kinds our CMS emits today
// (heading h1-h4, paragraph, list/listitem, link, text, linebreak, table,
// plus the text-format bitflags). Add cases as new node kinds appear.
//
// Payload's payload-types declare lexical nodes loosely — `children` is
// `unknown` because the type can't enumerate all possible nodes. We cast
// internally and only read fields we know exist for the supported kinds.

import type { JSX } from "react";
import type { LexRoot } from "@/lib/cms";

type AnyNode = {
	type: string;
	tag?: string;
	text?: string;
	format?: number | string;
	headerState?: number;
	children?: AnyNode[];
	fields?: { url?: string; newTab?: boolean; linkType?: string };
};

// A heading whose text ends in `{#some-id}` gets that id; the marker is not
// shown. The id is the same in every language, so links can point at it.
const ANCHOR = /\s*\{#([a-z0-9-]+)\}\s*$/;

function headingAnchor(children: AnyNode[] = []): {
	id?: string;
	children: AnyNode[];
} {
	const last = children.at(-1);
	const text = last?.type === "text" ? (last.text ?? "") : "";
	const match = ANCHOR.exec(text);
	if (!last || !match) return { children };
	return {
		id: match[1],
		children: [
			...children.slice(0, -1),
			{ ...last, text: text.slice(0, match.index) },
		],
	};
}

function renderNodes(nodes: AnyNode[] | undefined): JSX.Element[] {
	return (nodes ?? []).map((n, i) => renderNode(n, i));
}

function renderNode(n: AnyNode, key: number): JSX.Element {
	switch (n.type) {
		case "text": {
			const format = typeof n.format === "number" ? n.format : 0;
			let el: JSX.Element = <>{n.text}</>;
			if (format & 1) el = <strong>{el}</strong>;
			if (format & 2) el = <em>{el}</em>;
			if (format & 8) el = <u>{el}</u>;
			if (format & 16) el = <code>{el}</code>;
			return <span key={key}>{el}</span>;
		}

		case "linebreak":
			return <br key={key} />;

		case "paragraph":
			return <p key={key}>{renderNodes(n.children)}</p>;

		case "heading": {
			const Tag = (n.tag ?? "h2") as keyof JSX.IntrinsicElements;
			const { id, children } = headingAnchor(n.children);
			return (
				<Tag key={key} id={id}>
					{renderNodes(children)}
				</Tag>
			);
		}

		case "list": {
			const Tag = n.tag === "ol" ? "ol" : "ul";
			return <Tag key={key}>{renderNodes(n.children)}</Tag>;
		}

		case "listitem":
			return <li key={key}>{renderNodes(n.children)}</li>;

		case "link": {
			const url = n.fields?.url ?? "#";
			const newTab = Boolean(n.fields?.newTab);
			return (
				<a
					key={key}
					href={url}
					{...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
				>
					{renderNodes(n.children)}
				</a>
			);
		}

		// A wide table scrolls inside its wrapper instead of widening the page.
		case "table":
			return (
				<div key={key} className="table-wrap">
					<table>
						<tbody>{renderNodes(n.children)}</tbody>
					</table>
				</div>
			);

		case "tablerow":
			return <tr key={key}>{renderNodes(n.children)}</tr>;

		case "tablecell":
			return n.headerState ? (
				<th key={key} scope="col">
					{renderNodes(n.children)}
				</th>
			) : (
				<td key={key}>{renderNodes(n.children)}</td>
			);

		default:
			return <span key={key} />;
	}
}

export default function RichText({
	data,
}: {
	data: LexRoot | null | undefined;
}) {
	if (!data?.root) return null;
	return <>{renderNodes(data.root.children as AnyNode[] | undefined)}</>;
}
