
// 参考: https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html

/**
 * @typedef {object} BaseTemplateConfig
 * @property {string} id
 * @property {string} name
 * @property {string} parseId
 */

/**
 * @typedef {Object.<string, Object.<string, string | number>>} TemplateConfigData
 */

/**
 * @typedef {BaseTemplateConfig & {data: TemplateConfigData}} TemplateConfig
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
 * @callback InjectCondition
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
 * @typedef {[InjectCondition, InjectCallback]} InjectCase
 */

/**
 * @typedef {'img' | 'txt' | 'link'} InjectElType
 */

/**
 * @typedef {Object.<string, string>} PosInfo
 */

/**
 * @type ModifierCallback
 */
const modifier = (node) => { }; // Exporting a value to ensure module is loaded

module.exports = {
    modifier,
};
