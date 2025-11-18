const fs = require("fs");
const path = require('path');
const { pathResolve, getRandomString } = require('./utils');

function parseTemplate(id) {
    const { ORIGINAL_TMPL_DIR, TMPL_DIR, TMPL_CONFIG_PATH } = pathResolve({ tmplId: id });

    // Copy original template files to working template directory
    fs.cpSync(ORIGINAL_TMPL_DIR, TMPL_DIR, { recursive: true });


    const tmplConfig = {
        id,
        // 同个模板多次解析时，parseId 不同，用于校验用户的页面配置是否匹配当前解析后的模板
        // (每次解析模板data-tmpl-el-id都会变化，导致同样的页面配置失败)
        parseId: getRandomString(),
    };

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

        console.log(`Parsed ${htmlFilePath}`);
    });

    fs.writeFileSync(TMPL_CONFIG_PATH, JSON.stringify(tmplConfig, null, 2), "utf-8");

    console.log(`Wrote tmpl-config.json for ${id}`);
}

module.exports = {
    parseTemplate,
};
