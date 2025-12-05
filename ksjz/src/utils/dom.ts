/**
 * 获取页面所有文本节点
 */
export function getAllTextNodes(root: HTMLElement = document.body) {
    const textNodes = [];
    const walker = document.createTreeWalker(
        root,
        NodeFilter.SHOW_TEXT,
        {
            acceptNode: function (node) {
                return typeof node.nodeValue === 'string'
                    && node.nodeValue.trim().length > 0
                    ? NodeFilter.FILTER_ACCEPT
                    : NodeFilter.FILTER_REJECT;
            }
        },
    );

    let node;
    // eslint-disable-next-line no-cond-assign
    while (node = walker.nextNode()) {
        textNodes.push(node);
    }

    return textNodes;
}
