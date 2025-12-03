const fs = require("fs");
const path = require('path');
const { pathResolve, readJsonFile } = require('./utils');

function renderPage(id) {
    const { tmplId, tmplDir, tmplConfigPath, pageConfigPath, pageDir, sitePageDir } = pathResolve({ pageId: id });

    // Copy template files to page directory
    fs.cpSync(tmplDir, pageDir, { recursive: true });

    const tmplConfig = readJsonFile(tmplConfigPath) || {};
    const pageConfig = readJsonFile(pageConfigPath) || {};

    if (pageConfig.tmplParseId === tmplConfig.parseId) {
        console.log(`Use page config ${pageConfigPath} (tmplParseId: ${tmplConfig.parseId}).`);
        fs.readdirSync(pageDir).forEach((file) => {
            if (!file.endsWith(".html")) {
                return;
            }

            const htmlFilePath = path.join(pageDir, file);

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
        console.log(`No available page config for page ${id} (tmplParseId: ${tmplConfig.parseId}).Init...`);
        const initPageConfig = {
            id,
            tmplId,
            tmplParseId: tmplConfig.parseId,
        };
        fs.writeFileSync(pageConfigPath, JSON.stringify(initPageConfig, null, 2), "utf-8");
    }

    // After rendering, move the page directory to the site page directory
    if (fs.existsSync(sitePageDir)) {
        // fs.rmSync(sitePageDir, { recursive: true, force: true });
        fs.renameSync(sitePageDir, `${sitePageDir}_bk_${Date.now()}`);
    }
    fs.renameSync(pageDir, sitePageDir);
    console.log(`Moved rendered page to site directory: ${sitePageDir}`);
}

module.exports = {
    renderPage,
};
