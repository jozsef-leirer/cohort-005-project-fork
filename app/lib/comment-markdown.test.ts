import { describe, it, expect } from "vitest";
import { renderComment } from "./comment-markdown.server";
import { untrustedMarkdown } from "./text";

// Every body in this file is a comment, so every one of them is untrusted.
const renderBody = (body: string) => renderComment(untrustedMarkdown(body));

describe("renderComment", () => {
  describe("markdown", () => {
    it("renders basic formatting", async () => {
      const html = await renderBody("**bold** and _italic_");

      expect(html).toContain("<strong>bold</strong>");
      expect(html).toContain("<em>italic</em>");
    });

    it("renders lists", async () => {
      const html = await renderBody("- one\n- two");

      expect(html).toContain("<li>one</li>");
    });

    it("highlights fenced code with shiki", async () => {
      const html = await renderBody("```typescript\nconst a = 1;\n```");

      expect(html).toContain("shiki");
      expect(html).toContain("const");
    });

    it("falls back to a plain block for unknown languages", async () => {
      const html = await renderBody("```brainfuck\n+++\n```");

      expect(html).toContain("<pre");
      expect(html).toContain("+++");
    });

    it("escapes markup inside code blocks", async () => {
      const html = await renderBody(
        "```html\n<script>alert(1)</script>\n```"
      );

      // shiki escapes as &#x3C; rather than &lt; — either is safe.
      expect(html).not.toContain("<script>");
      expect(html).not.toContain("</script>");
    });

    it("escapes markup inside inline code", async () => {
      const html = await renderBody("use `<script>` carefully");

      expect(html).not.toContain("<script>");
    });
  });

  describe("raw HTML", () => {
    it("escapes a script tag instead of emitting it", async () => {
      const html = await renderBody("<script>alert('xss')</script>");

      expect(html).not.toContain("<script>");
      expect(html).toContain("&lt;script&gt;");
    });

    it("escapes an event-handler attribute", async () => {
      const html = await renderBody('<img src=x onerror="alert(1)">');

      expect(html).not.toContain("<img");
      expect(html).not.toContain("onerror=\"alert(1)\"");
    });

    it("escapes an iframe", async () => {
      const html = await renderBody('<iframe src="https://evil.test">');

      expect(html).not.toContain("<iframe");
    });

    it("escapes inline HTML mixed into a paragraph", async () => {
      const html = await renderBody("hello <b onclick='x()'>there</b>");

      expect(html).not.toContain("<b onclick");
      expect(html).toContain("&lt;b onclick");
    });

    it("escapes a style tag", async () => {
      const html = await renderBody("<style>body{display:none}</style>");

      expect(html).not.toContain("<style>");
    });
  });

  describe("links", () => {
    it("keeps http and https links and marks them nofollow", async () => {
      const html = await renderBody("[docs](https://example.test/a)");

      expect(html).toContain('href="https://example.test/a"');
      expect(html).toContain('rel="nofollow noopener noreferrer"');
      expect(html).toContain('target="_blank"');
    });

    it("keeps relative links", async () => {
      const html = await renderBody("[lesson](/courses/x/lessons/1)");

      expect(html).toContain('href="/courses/x/lessons/1"');
    });

    it("downgrades a javascript: link to plain text", async () => {
      const html = await renderBody("[click](javascript:alert(1))");

      expect(html).not.toContain("javascript:");
      expect(html).not.toContain("<a ");
      expect(html).toContain("click");
    });

    it("downgrades a data: link to plain text", async () => {
      const html = await renderBody(
        "[click](data:text/html;base64,PHNjcmlwdD4=)"
      );

      expect(html).not.toContain("<a ");
    });

    it("downgrades a protocol-relative link", async () => {
      const html = await renderBody("[click](//evil.test)");

      expect(html).not.toContain("<a ");
    });

    it("escapes quotes in a link title", async () => {
      const html = await renderBody(
        '[x](https://example.test "a" onmouseover="alert(1)")'
      );

      expect(html).not.toContain('onmouseover="alert(1)"');
    });

    it("keeps autolinks", async () => {
      const html = await renderBody("<https://example.test>");

      expect(html).toContain('href="https://example.test/"');
    });
  });

  describe("images", () => {
    it("drops images, keeping only the alt text", async () => {
      const html = await renderBody("![tracking](https://evil.test/px.gif)");

      expect(html).not.toContain("<img");
      expect(html).toContain("tracking");
    });
  });
});
