const fs = require("fs");
const path = require('path');
const { pathResolve, readJsonFile } = require('./utils');

function renderPage(id) {
    const { TMPL_DIR, TMPL_CONFIG_PATH, PAGE_CONFIG_PATH, PAGE_DIR, SITE_PAGE_DIR } = pathResolve({ pageId: id });

    // Copy template files to page directory
    fs.cpSync(TMPL_DIR, PAGE_DIR, { recursive: true });

    const tmplConfig = readJsonFile(TMPL_CONFIG_PATH) || {};
    const pageConfig = readJsonFile(PAGE_CONFIG_PATH) || {};

    if (pageConfig.tmplParseId === tmplConfig.parseId) {
        console.log(`Use page config ${PAGE_CONFIG_PATH} (tmplParseId: ${tmplConfig.parseId}).`);
        fs.readdirSync(PAGE_DIR).forEach((file) => {
            if (!file.endsWith(".html")) {
                return;
            }

            const htmlFilePath = path.join(PAGE_DIR, file);

            const content = fs.readFileSync(htmlFilePath, "utf-8");
            const updatedContent = content.replace(/(<img\b[^>]+data-tmpl-el-id="([^"]+)" )\bsrc="[^"]+"/g, (match, prefix, elementId) => {
                const imgConfig = pageConfig[elementId];
                if (imgConfig && imgConfig.src) {
                    return `${prefix}src="${imgConfig.src}"`;
                }
                return match;
            });

            fs.writeFileSync(htmlFilePath, updatedContent, "utf-8");

            console.log(`Rendered ${htmlFilePath}`);
        });
    } else {
        console.log(`No available page config for page ${id} (tmplParseId: ${tmplConfig.parseId}).`);
    }

    // After rendering, move the page directory to the site page directory
    if (fs.existsSync(SITE_PAGE_DIR)) {
        fs.rmSync(SITE_PAGE_DIR, { recursive: true, force: true });
    }
    fs.renameSync(PAGE_DIR, SITE_PAGE_DIR);
    console.log(`Moved rendered page to site directory: ${SITE_PAGE_DIR}`);
}

module.exports = {
    renderPage,
};
