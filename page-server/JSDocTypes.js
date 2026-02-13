
// 参考: https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html

/**
 * @typedef {object} BaseTemplateConfig
 * @property {string} id
 * @property {string} name
 * @property {string} parseId
 * @property {number} createTime
 * @property {number} updateTime
 */

/**
 * @typedef {object} BasePageConfig
 * @property {string} id
 * @property {string} name
 * @property {string} tmplId
 * @property {string} tmplName
 * @property {string} userId
 * @property {number} createTime
 * @property {number} updateTime
 * @property {string} [title]
 * @property {string} [domain]
 */

/**
 * @typedef {Object.<string, Object.<string, any>>} RenderData
 */

/**
 * @typedef {BaseTemplateConfig & {data: RenderData}} TemplateConfig
 */

/**
 * @typedef {BasePageConfig & {data: RenderData}} PageConfig
 */

/**
 * @typedef {PageConfig & {modified: boolean}} MergedPageConfig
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
 * @param {Document} document
 * @returns {void}
 */

/**
 * @callback ModifyCondition
 * @param {Node} node
 * @returns {boolean}
 */

/**
 * @template T
 * @callback InjectCallback
 * @param {T} options
 * @returns {void}
 */

/**
 * @template T
 * @typedef {[ModifyCondition, InjectCallback<T>]} InjectCase
 */

/**
 * @typedef {object} TemplateInjectParams
 * @property {Node} node
 * @property {Document} document
 * @property {TemplateConfig} tmplConfig
 * @property {PositionInfo} positionInfo
 * @property {TemplateConfig | null} existTmplConfig
 * @property {PositionInfo | null} existPositionInfo
 */

/**
 * @typedef {InjectCase<TemplateInjectParams>} TemplateInjectCase
 */

/**
 * @typedef {'tmpl' | 'page'} PageType
 */

/**
 * @typedef {object} RenderBaseOptions
 * @property {PageType} pageType
 * @property {RenderData} renderData
 */

/**
 * @typedef {RenderBaseOptions & {pageType: 'tmpl', tmplId: string, tmplConfig: TemplateConfig}} RenderTmplOptions
 */

/**
 * @typedef {Omit<RenderTmplOptions, 'pageType'> & {pageType: 'page', pageId: string, pageConfig: PageConfig, mergedPageConfig: MergedPageConfig}} RenderPageOptions
 */

/**
 * @typedef {RenderTmplOptions | RenderPageOptions} RenderOptions
 */

/**
 * @typedef {RenderOptions & {node: Node, document: Document}} PageInjectParams
 */

/**
 * @typedef {InjectCase<PageInjectParams>} PageInjectCase
 */

/**
 * @typedef {PageInjectParams & {element: HTMLElement, tmplElId: string}} RenderCallbackParams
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
// /**
//  * @typedef {object} RenderCallbackMap
//  * @property {RenderCallback} img
//  * @property {RenderCallback} txt
//  * @property {RenderCallback} link
//  */
/**
 * @typedef {Object.<string, RenderCallback>} RenderCallbackMap
 */

/**
 * @typedef {object} SetModify
 * @property {'set'} type
 * @property {any} value
 */

/**
 * @typedef {object} RemoveModify
 * @property {'remove'} type
 * @property {any} value
 */

/**
 * @typedef {SetModify | RemoveModify} Modify
 */

/**
 * @typedef {Object.<string, Modify>} ModuleModifys
 */

/**
 * @typedef {Object.<string, ModuleModifys>} PageModifys
 */

/**
 * @type {ModifierCallback}
 */
const modifier = (node) => { }; // Exporting a value to ensure module is loaded

module.exports = {
    modifier,
};
