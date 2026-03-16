import { useState, useCallback } from "react";

const ROW_HEIGHT = 64;   // px — height of each data row
const BUFFER_ROWS = 5;   // extra rows above and below viewport

/**
 * Custom virtualization hook.
 *
 * MATH EXPLANATION:
 *
 * Given scrollTop (px from top of the scroll container):
 *
 *   startIndex = floor(scrollTop / ROW_HEIGHT) - BUFFER
 *             → clamp to [0, data.length]
 *             → finds the first row whose top edge is above the viewport
 *
 *   visibleCount = ceil(containerHeight / ROW_HEIGHT)
 *              → how many rows can fit in one viewport height
 *
 *   endIndex = startIndex + visibleCount + (BUFFER * 2)
 *           → clamp to [0, data.length]
 *           → last row index to render (exclusive)
 *
 *   offsetY = startIndex * ROW_HEIGHT
 *           → absolute top position of the first rendered row
 *           → everything above is not rendered, but the spacer div
 *             still occupies (totalHeight = data.length * ROW_HEIGHT) px
 *             so the scrollbar reflects the real content height
 *
 * DOM structure required:
 *   <scroll-container style={height: containerHeight, overflowY: scroll}>
 *     <spacer style={height: totalHeight, position: relative}>
 *       <rows-wrapper style={position: absolute, top: offsetY}>
 *         {visibleRows}
 *       </rows-wrapper>
 *     </spacer>
 *   </scroll-container>
 */
export function useVirtualization(data, containerHeight = 600) {
  const [scrollTop, setScrollTop] = useState(0);

  const totalHeight = data.length * ROW_HEIGHT;

  const startIndex = Math.max(
    0,
    Math.floor(scrollTop / ROW_HEIGHT) - BUFFER_ROWS
  );

  const visibleCount = Math.ceil(containerHeight / ROW_HEIGHT);

  const endIndex = Math.min(
    data.length,
    startIndex + visibleCount + BUFFER_ROWS * 2
  );

  const offsetY = startIndex * ROW_HEIGHT;
  const visibleRows = data.slice(startIndex, endIndex);

  const handleScroll = useCallback((e) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  return {
    totalHeight,
    offsetY,
    visibleRows,
    handleScroll,
    ROW_HEIGHT,
    startIndex,
  };
}
