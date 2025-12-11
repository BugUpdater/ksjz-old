
// 参考: https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html

/**
 * @typedef {object} BaseTemplateConfig
 * @property {string} id
 * @property {string} name
 * @property {string} parseId
 */

/**
 * @typedef {object} BasePageConfig
 * @property {string} id
 * @property {string} name
 * @property {string} tmplId
 * @property {string} tmplName
 * @property {string} userId
 * @property {string} title
 */

/**
 * @typedef {Object.<string, Object.<string, string | number>>} TemplateConfigData
 */

/**
 * @typedef {BaseTemplateConfig & {data: TemplateConfigData}} TemplateConfig
 */

/**
 * @typedef {BasePageConfig & {data: TemplateConfigData}} PageConfig
 */

/**
 * @typedef {Object.<string, Array<Object.<string, string>>>} PositionInfoData
 */

/**
 * @typedef {BaseTemplateConfig & {data: PositionInfoData}} PositionInfo
 */

/**
 * @callback ModifierCallback
 * @param {Node} node
 * @returns {void}
 */

/**
 * @callback ModifyCondition
 * @param {Node} node
 * @returns {boolean}
 */

/**
 * @typedef {object} InjectCallbackParams
 * @property {Node} node
 * @property {TemplateConfig} tmplConfig
 * @property {PositionInfo} positionInfo
 * @property {TemplateConfig | null} existTmplConfig
 * @property {PositionInfo | null} existPositionInfo
 */

/**
 * @callback InjectCallback
 * @param {InjectCallbackParams} options
 * @returns {void}
 */

/**
 * @typedef {[ModifyCondition, InjectCallback]} InjectCase
 */

/**
 * @typedef {object} RenderCallbackParams
 * @property {Node} node
 * @property {string} tmplElId
 * @property {TemplateConfig} tmplConfig
 * @property {PageConfig} pageConfig
 */

/**
 * @callback RenderCallback
 * @param {RenderCallbackParams} options
 * @returns {void}
 */

/**
 * @typedef {'img' | 'txt' | 'link'} ModifyElType
 */

/**
 * @typedef {Object.<string, string>} PosInfo
 */

// * @typedef {Object.<ModifyElType, RenderCallback>} RenderCallbackMap 没生效
//  * @typedef {Object.<'img' | 'txt' | 'link', RenderCallback>} RenderCallbackMap  没生效
/**
 * @typedef {object} RenderCallbackMap
 * @property {RenderCallback} img
 * @property {RenderCallback} txt
 * @property {RenderCallback} link
 */

/**
 * @type ModifierCallback
 */
const modifier = (node) => { }; // Exporting a value to ensure module is loaded

module.exports = {
    modifier,
};
