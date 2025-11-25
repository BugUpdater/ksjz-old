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
