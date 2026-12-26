/**
 * Where to cut a long report into pages.
 *
 * All numbers are CSS pixels from the top of the report. A page never ends
 * inside a line of text or inside an image, and it ends between table rows
 * when that leaves the page reasonably full.
 */
export type Span = { top: number; bottom: number };

export type PageLayout = {
  height: number;
  /** Text lines, images, and anything else that must stay whole. */
  solid: Span[];
  /** Good places to end a page, such as the end of a table row. */
  preferred: number[];
  /** Repeat the table header on pages that continue the table. */
  header: Span | null;
  table: Span | null;
};

export type ReportPage = Span & { repeatHeader: boolean };

/** A preferred break is used when the page is at least this full. */
const FULL_ENOUGH = 0.7;
/** Empty space to keep between a cut and the nearest text. */
const CLEARANCE = 1;

export function planPages(
  layout: PageLayout,
  firstPageHeight: number,
  nextPageHeight: number
): ReportPage[] {
  const { height, solid, preferred, header, table } = layout;
  const headerHeight = header ? header.bottom - header.top : 0;
  const continuesTable = (y: number) =>
    Boolean(header && table && y > header.bottom + CLEARANCE && y < table.bottom - CLEARANCE);
  const isClear = (y: number) =>
    !solid.some((span) => y > span.top - CLEARANCE && y < span.bottom + CLEARANCE);

  const pages: ReportPage[] = [];
  let top = 0;
  while (top < height - 1) {
    const repeatHeader = pages.length > 0 && continuesTable(top);
    const room =
      (pages.length === 0 ? firstPageHeight : nextPageHeight) -
      (repeatHeader ? headerHeight : 0);
    if (top + room >= height) {
      pages.push({ top, bottom: height, repeatHeader });
      break;
    }
    const limit = top + room;
    let bottom = preferred
      .filter((y) => y <= limit && y >= top + room * FULL_ENOUGH && isClear(y))
      .reduce((best, y) => Math.max(best, y), 0);
    if (!bottom) {
      bottom = limit;
      while (bottom > top + room * 0.25 && !isClear(bottom)) bottom -= 1;
      if (!isClear(bottom)) bottom = limit;
    }
    pages.push({ top, bottom, repeatHeader });
    top = bottom;
  }
  return pages;
}

/** Measure a rendered report. */
export function measureReport(node: HTMLElement): PageLayout {
  const origin = node.getBoundingClientRect().top;
  const span = (rect: DOMRect): Span => ({
    top: rect.top - origin,
    bottom: rect.bottom - origin,
  });
  const solid: Span[] = [];

  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walker.nextNode()) {
    if (!walker.currentNode.textContent?.trim()) continue;
    range.selectNodeContents(walker.currentNode);
    for (const rect of range.getClientRects()) {
      if (rect.height > 0) solid.push(span(rect));
    }
  }
  node.querySelectorAll("img").forEach((img) => {
    solid.push(span(img.getBoundingClientRect()));
  });

  const tableNode = node.querySelector("table");
  const headNode = tableNode?.querySelector("thead");
  const table = tableNode ? span(tableNode.getBoundingClientRect()) : null;
  const header = headNode ? span(headNode.getBoundingClientRect()) : null;
  // The header stays with the first lines of the first row.
  if (header) solid.push({ top: header.top, bottom: header.bottom + 32 });

  const preferred = [
    ...[...node.children].map((child) => span(child.getBoundingClientRect()).bottom),
    ...[...node.querySelectorAll("tbody tr")].map(
      (row) => span(row.getBoundingClientRect()).bottom
    ),
  ].map((y) => Math.ceil(y) + 1);

  return { height: node.scrollHeight, solid, preferred, header, table };
}
