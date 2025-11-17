const fs = require("fs");
const path = require('path');

const [_id] = process.argv.slice(2);
const id = _id || "1763364817-xxx";

const PAGE_CONFIG_PATH = path.join(__dirname, `${id}.json`);
const PAGE_DIR = path.join(__dirname, id);

const [tmplId] = id.split('-');
const TMPL_DIR = path.join(__dirname, tmplId);

let pageConfig = {};
if (fs.existsSync(PAGE_CONFIG_PATH)) {
    try {
        pageConfig = JSON.parse(fs.readFileSync(PAGE_CONFIG_PATH, "utf-8"));
    } catch (error) {
        console.error('Error parsing page config JSON:', error);
    }
}

// Copy template files to page directory
fs.cpSync(TMPL_DIR, PAGE_DIR, {recursive: true});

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
