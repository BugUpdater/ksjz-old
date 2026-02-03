// const {getTextNodesFromHTML } = require('./dom');

module.exports = {
    ...require('./common'),
    ...require('./path'),
    ...require('./file'),
    ...require('./dom'),
    ...require('./size'),
    ...require('./encoding'),
    ...require('./page'),
};
