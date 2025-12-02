const express = require('express');
const { setUpFileServices } = require('./file');

// JSDoc ref: https://stackoverflow.com/questions/27266857/how-to-annotate-express-middlewares-with-jsdoc

/**
 * @param {express.Express} app
 */
function setUpServices(app) {
    // file
    setUpFileServices(app);
}

module.exports = {
    setUpServices,
};
