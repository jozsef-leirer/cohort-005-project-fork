// Four kinds of string live in Cadence, and to the compiler every one of them
// is just `string`. The dangerous pair is the two kinds of Markdown: lesson
// content and sales copy are written by Instructors and go through
// renderMarkdown, which lets raw HTML through, while comments are written by
// Students and must go through renderComment, which escapes it. Rendering one
// with the other's renderer is stored XSS against every reader.
//
// See docs/adr/0013-brand-text-by-what-may-be-in-it.md.

declare const kind: unique symbol;

type Branded<K extends string> = string & { readonly [kind]: K };

/** Text shown as written. Never rendered as markup. */
export type PlainText = Branded<"PlainText">;

/** Markdown from an Instructor or Platform Admin. Raw HTML is allowed. */
export type TrustedMarkdown = Branded<"TrustedMarkdown">;

/** Markdown from a Student. Raw HTML must be escaped away. */
export type UntrustedMarkdown = Branded<"UntrustedMarkdown">;

/** Rendered markup. The only thing `dangerouslySetInnerHTML` should be given. */
export type Html = Branded<"Html">;

// Each of these asserts something the compiler cannot check, so calling one is
// the moment a trust decision gets made. Grep for them to find every such
// moment.

export const plainText = (text: string) => text as PlainText;
export const trustedMarkdown = (text: string) => text as TrustedMarkdown;
export const untrustedMarkdown = (text: string) => text as UntrustedMarkdown;
export const html = (markup: string) => markup as Html;
