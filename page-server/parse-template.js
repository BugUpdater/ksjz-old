const fs = require("fs");
const path = require('path');

const [_id] = process.argv.slice(2);
const id = _id || "1763349278";

const ORIGINAL_TMPL_DIR = path.resolve(__dirname, '../../sites/page-tmpl.ksjz.store', id);

const TMPL_DIR = path.join(__dirname, id);
const TMPL_CONFIG_PATH = path.join(TMPL_DIR, 'tmpl-config.json');

// Copy original template files to working template directory
fs.cpSync(ORIGINAL_TMPL_DIR, TMPL_DIR, {recursive: true});

const getRandomString = () => Math.random().toString(36).substring(2);

const tmplConfig = {};

fs.readdirSync(TMPL_DIR).forEach((file) => {
    if (!file.endsWith(".html")) {
        return;
    }

    const htmlFilePath = path.join(TMPL_DIR, file);

    const content = fs.readFileSync(htmlFilePath, "utf-8");
    const updatedContent = content.replace(/(<img\b[^>]+)(\bsrc="([^"]+)")/g, (match, prefix, srcProp, url) => {
        const elementId = `img-${getRandomString()}`;
        tmplConfig[elementId] = {
            type: "image",
            src: url,
        };
        return `${prefix}data-tmpl-el-id="${elementId}" ${srcProp}`;
    });

    fs.writeFileSync(htmlFilePath, updatedContent, "utf-8");

    console.log(`Processed ${htmlFilePath}`);
});

fs.writeFileSync(TMPL_CONFIG_PATH, JSON.stringify(tmplConfig, null, 2), "utf-8");

console.log(`Wrote tmpl-config.json for ${id}`);
