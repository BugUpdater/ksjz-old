
// 参考: https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html

// 对象定义示例
// /**
//  * @typedef {object} User
//  * @property {number} id
//  * @property {string} name
//  */

/**
 * @callback ModifierCallback
 * @param {Node} node
 * @returns {void}
 */

/**
 * @type ModifierCallback
 */
const modifier = (node) => { }; // Exporting a value to ensure module is loaded

module.exports = {
    modifier,
};
