/**
 * @import { TemplateConfig, PageConfig } from '../JSDocTypes.js'
 */

/**
 * 给 TemplateConfig 或 PageConfig 对象添加 txt-文本元素的 value 字段，兼容旧数据结构
 * @param {TemplateConfig | PageConfig} config 
 */
function appendTextValueKey(config) {
    const { data } = config;
    if (!data) {
        return;
    }

    Object.entries(data).forEach(([elId, elData]) => {
        if (elId.startsWith('txt-') && !('value' in elData)) {
            elData.value = elData.text;
        }
    });

    return config;
}

module.exports = {
    appendTextValueKey,
};
