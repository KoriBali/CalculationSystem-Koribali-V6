import { mmToPx } from "../utils/unitConventer";

// ─── SHARED HELPER ───────────────────────────────────────────────────────────

/**
 * Core A4 pagination engine — distributes blocks across pages based on zHeight.
 * Each project type passes different ptValue and pageHeader to account for
 * their unique layout measurements.
 *
 * @param {object[]} blocks     - Array of block objects with id and node
 * @param {object}   measureRef - Ref to the measurement container DOM element
 * @param {number}   ptValue    - Top padding discount applied to the first block per page
 * @param {number}   pageHeader - Height of the page header in px
 */
function paginateA4({ blocks, measureRef, ptValue, pageHeader }) {
  // Bail early if the measurement container isn't mounted yet
  if (!measureRef.current) return [];

  const children = Array.from(measureRef.current.children);

  // Measure the container to get the available page height
  const measureRect = measureRef.current.getBoundingClientRect();
  const pageHeight = measureRect.height;

  // Convert mm margins to px
  const paddingBottomPx = mmToPx(15);
  const paddingTopMargin = mmToPx(15);

  // Effective content area per page after subtracting margins and header
  const pageLimit =
    pageHeight - paddingTopMargin - paddingBottomPx - pageHeader;

  const pages = [];
  let currentPage = [];
  let currentHeight = 0;
  let pageNum = 1;

  console.log(
    `%c START PAGINATION | Limit: ${pageLimit?.toFixed ? pageLimit.toFixed(2) : pageLimit}px `,
    "background: #222; color: #bada55; font-weight: bold;",
  );

  // Pre-measure all DOM children heights in one pass to avoid layout thrashing
  const heightMap = new Map();
  children.forEach((child) => {
    heightMap.set(child.dataset.id, child.getBoundingClientRect().height);
  });

  blocks.forEach((block) => {
    if (!block) return;

    // Dedicated standalone page block (e.g., Page 2 Schematic):
    // Always occupies its own single page and NEVER merges with blocks before or after it.
    if (block.dedicatedPage) {
      if (currentPage.length > 0) {
        pages.push(currentPage);
        currentPage = [];
        currentHeight = 0;
        pageNum++;
      }

      pages.push({
        __dedicatedPage: true,
        id: block.id,
        renderPage: block.renderPage,
        node: block.node,
      });

      console.log(
        `[P${pageNum}] ID: %c${String(block.id || "").padEnd(14)}%c | DEDICATED SINGLE PAGE`,
        "color: #9C27B0; font-weight: bold;",
        "color: inherit;",
      );

      pageNum++;
      return;
    }

    const h = heightMap.get(block.id);

    // Skip blocks that have no measured DOM node
    if (h === undefined) return;

    // First block on a page gets a top padding discount (block.ptValue overrides default ptValue)
    const blockPtDiscount = block.ptValue ?? ptValue;
    const isFirstBlockInPage = currentPage.length === 0;
    let effectiveHeight = isFirstBlockInPage ? h - blockPtDiscount : h;

    // If block doesn't fit on a non-empty page, flush current page and start a new one
    if (
      currentPage.length > 0 &&
      currentHeight + effectiveHeight > pageLimit + 0.5
    ) {
      console.log(
        `%c ---- PAGE ${pageNum} FULL (Break) ---- `,
        "color: #ff4500; font-weight: bold;",
      );

      pages.push(currentPage);
      currentPage = [];
      currentHeight = 0;
      pageNum++;

      // Recalculate discount since this block is now first on the new page
      effectiveHeight = h - blockPtDiscount;
    }

    currentPage.push(block.node);
    currentHeight += effectiveHeight;

    // Log block placement details for debugging pagination
    console.log(
      `[P${pageNum}] ID: %c${String(block.id || "").padEnd(14)}%c | ` +
        `H-Asli: ${(Number(h) || 0).toFixed(2)}px | ` +
        `H-Efektif: %c${(Number(effectiveHeight) || 0).toFixed(2)}px%c | ` +
        `Total: %c${(Number(currentHeight) || 0).toFixed(2)}px%c / ${(Number(pageLimit) || 0).toFixed(2)}px`,
      "color: #2196F3; font-weight: bold;",
      "color: inherit;",
      "color: #4CAF50; font-weight: bold;",
      "color: inherit;",
      "color: #E91E63; font-weight: bold;",
      "color: inherit;",
    );
  });

  // Push the last page if it has any remaining blocks
  if (currentPage.length) {
    pages.push(currentPage);
    console.log(
      `%c END PAGINATION | Total Pages: ${pageNum} `,
      "background: #222; color: #bada55; font-weight: bold;",
    );
  }

  return pages;
}

// ─── PUBLIC API ───────────────────────────────────────────────────────────────

// Paginate blocks for lighting pole report layout
// ptValue and pageHeader are tuned specifically for lighting pole page dimensions
export function paginateA4LightingPole({ blocks, measureRef }) {
  return paginateA4({
    blocks,
    measureRef,
    ptValue: 20, // top padding discount for lighting pole layout
    pageHeader: 22.53, // header height for lighting pole page
  });
}

// Paginate blocks for signboard-project report layout
// ptValue and pageHeader are tuned specifically for signboard-project page dimensions
export function paginateA4Signboard({ blocks, measureRef }) {
  return paginateA4({
    blocks,
    measureRef,
    ptValue: 15, // top padding discount for signboard-project layout
    pageHeader: 21.53, // header height for signboard-project page
  });
}
