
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
 * @typedef {object} TmplPathInfo
 * @property {string} tmplId 模板id
 * @property {string} originalTmplDir 原始模板目录
 * @property {string} tmplDir 解析后的模板目录 (标记节点、注入脚本) -- 临时目录 (处理完成再移至 siteTmplDir)
 * @property {string} tmplConfigPath 临时目录 模板配置路径
 * @property {string} positionInfoPath 临时目录 位置信息路径
 * @property {string} siteTmplDir 解析后的模板目录 (标记节点、注入脚本) -- 站点目录 (暴露到公共访问)
 * @property {string} siteTmplConfigPath 站点目录 模板配置路径
 * @property {string} sitePositionInfoPath 站点目录 位置信息路径
 */

/**
 * @typedef {object} PagePathInfo
 * @property {string} pageId 页面id
 * @property {string} pageConfigPath 页面配置路径
 * @property {string} deletedPageConfigPath 已删除页面配置路径
 * @property {string} pageDir 页面临时目录 (渲染后再移至 sitePageDir 防止渲染过程中页面不可访问)
 * @property {string} sitePageDir 页面站点目录 (暴露到公共访问)
 * @property {string} siteDeletedPageDir 已删除页面站点目录
 */

/**
 * @type {ModifierCallback}
 */
const modifier = (node) => { }; // Exporting a value to ensure module is loaded

module.exports = {
    modifier,
};
