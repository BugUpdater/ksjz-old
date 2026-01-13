// const {getTextNodesFromHTML } = require('./dom');

module.exports = {
    ...require('./common'),
    ...require('./path'),
    ...require('./file'),
    ...require('./dom'),
    ...require('./config'),
    ...require('./size'),
    ...require('./encoding'),
};
