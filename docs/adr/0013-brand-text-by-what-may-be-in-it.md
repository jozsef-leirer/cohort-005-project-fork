# Brand text by what may be in it

Cadence holds four kinds of string the compiler cannot tell apart: plain text, Markdown written by an Instructor (`lessons.content`, `courses.sales_copy`), Markdown written by a Student (`comments.body`), and rendered HTML. The two kinds of Markdown take different renderers — `renderMarkdown` lets raw HTML through because it serves trusted authors, `renderComment` escapes it — so putting a comment through the trusting one is stored XSS against every reader of that lesson, including the Instructor and any Platform Admin who opens the questions queue. The only thing that stood in the way was a prose comment repeated in three files. `app/lib/text.ts` now gives each kind a branded type (`PlainText`, `TrustedMarkdown`, `UntrustedMarkdown`, `Html`), the renderers say which they accept, and the mistake is a compile error.

## Considered Options

- **A class wrapping the string.** Rejected: it survives to runtime, so every value crossing a loader boundary would need rehydrating. A brand is erased before the code runs, and loader data stays plain JSON.
- **One `Markdown` type, with trust left to the author.** Rejected: trusted versus untrusted is the distinction that bites, and collapsing it is the bug this exists to stop.
- **Branding the columns in `app/db/schema.ts` with `$type<…>()`.** Not taken yet: it would brand each value at its source, the way `$type<UserRole>()` already does, but every insert and every seeded row would then need a constructor too. Worth revisiting on its own.

## Consequences

A string becomes branded only by passing through `plainText`, `trustedMarkdown`, `untrustedMarkdown` or `html`, each of which asserts what the compiler cannot check. Calling one is therefore a trust decision, and grepping for the four names finds every place one is made. Text that may carry markup gets its own brand from now on rather than riding on `string`.
