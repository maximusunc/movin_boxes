// Just enough Markdown for puzzle briefs: paragraphs, **bold**, *italic* and `code`.
// Escapes HTML first, so puzzle text can't inject markup.
const esc = (s: string) => s.replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);

export function renderMarkdown(src: string): string {
  return src.trim().split(/\n{2,}/).map(par => {
    const html = esc(par)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(/\n/g, " ");
    return "<p>" + html + "</p>";
  }).join("");
}
