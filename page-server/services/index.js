const express = require('express');
const { setUpFileServices } = require('./file');
const { setUpTemplateServices } = require('./template');
const { setUpPageServices } = require('./page');
const { setUpScriptServices } = require('./script');
const { setUpHnanstServices } = require('./hnanst');

// JSDoc ref: https://stackoverflow.com/questions/27266857/how-to-annotate-express-middlewares-with-jsdoc

/**
 * @param {express.Express} app
 */
function setUpServices(app) {
    // file
    setUpFileServices(app);
    // template
    setUpTemplateServices(app);
    // page
    setUpPageServices(app);
    // script
    setUpScriptServices(app);
    // hnanst
    setUpHnanstServices(app);
}

module.exports = {
    setUpServices,
};
