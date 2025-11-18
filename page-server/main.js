const [type, id] = process.argv.slice(2);

if (type === 'parse') {
    const { parseTemplate } = require('./parse');
    parseTemplate(id);
} else if (type === 'render') {
    const { renderPage } = require('./render');
    renderPage(id);
} else {
    console.error('Unknown command type. Use "parse" or "render".');
}
