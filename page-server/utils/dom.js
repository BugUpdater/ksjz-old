const { JSDOM } = require('jsdom');

function getTextNodesFromHTML(htmlString) {
    const jsDom = new JSDOM(htmlString);
    const { document } = jsDom.window;

    const walker = document.createTreeWalker(
        document.body,
        4, // NodeFilter.SHOW_TEXT
        {
            acceptNode: function (node) {
                return typeof node.nodeValue === 'string'
                    && node.nodeValue.trim().length > 0
                    ? 1 // NodeFilter.FILTER_ACCEPT
                    : 2; // NodeFilter.FILTER_REJECT;
            }
        },
    );

    const textNodes = [];
    let node;
    while (node = walker.nextNode()) {
        textNodes.push(node);
    }

    return textNodes;
}

function modifyDomToHTML(htmlString, modifier) {
    const jsDom = new JSDOM(htmlString);
    const { document } = jsDom.window;

    const walker = document.createTreeWalker(
        document.body,
    );

    let node;
    while (node = walker.nextNode()) {
        modifier && modifier(node);
    }

    return jsDom.serialize();
}

module.exports = {
    getTextNodesFromHTML,
    modifyDomToHTML,
};
