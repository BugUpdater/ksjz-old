/**
 * 获取最近的可滚动父元素
 * @ref https://stackoverflow.com/questions/35939886/find-first-scrollable-parent
 */
export function getScrollParent(node: HTMLElement | null): HTMLElement | null {
    if (node == null) {
        return null;
    }

    if (node.scrollHeight > node.clientHeight) {
        return node;
    } else {
        return getScrollParent(node.parentNode as HTMLElement);
    }
}


/**
 * Universal function to get text node rectangle
 */
export function getTextNodeRect(textNode: Text, startOffset = 0, endOffset: number | null = null) {
    // Validate it's a text node
    if (textNode.nodeType !== Node.TEXT_NODE) {
        throw new Error('Node must be a text node');
    }

    const range = document.createRange();

    if (endOffset === null) {
        // Get entire text node
        range.selectNodeContents(textNode);
    } else {
        // Get partial text
        range.setStart(textNode, startOffset);
        range.setEnd(textNode, endOffset);
    }

    return range.getBoundingClientRect();
}

/**
 * Multi-line Text Rectangles
 * @note
 * - getBoundingClientRect() returns ONE rect (smallest box containing all)
 * - getClientRects() returns MULTIPLE rects (one per line)
 * - 空文本节点 会返回 空数组
 */
export function getMultiLineTextRects(textNode: Text) {
    const range = document.createRange();
    range.selectNodeContents(textNode);

    // getClientRects() returns a DOMRectList for multi-line text
    const rects = range.getClientRects();

    // Convert to array
    return Array.from(rects);
}

export function addHighlightRect(rect: DOMRect) {
    const div = document.createElement('div');
    div.classList.add('tmpl-el-highlight-rect');
    div.style.setProperty('top', `${rect.top}px`);
    div.style.setProperty('left', `${rect.left}px`);
    div.style.setProperty('width', `${rect.width}px`);
    div.style.setProperty('height', `${rect.height}px`);
    document.body.appendChild(div);
}

export function removeAllHighlightRect() {
    document.querySelectorAll('.tmpl-el-highlight-rect').forEach(el => el.remove());
}
