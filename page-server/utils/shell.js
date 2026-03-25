const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

function execScript(script) {
    return new Promise((resolve, reject) => {
        exec(script, (error, stdout, stderr) => {
            if (error) reject({ error, stderr });
            else resolve({ stdout, stderr });
        });
    });
}

function execShellDirScript(script) {
    const shellDir = '_codes/Shell/';
    const fullDir = fs.existsSync(shellDir) ? shellDir : path.join('~/files/codes/notes', shellDir);
    return execScript(fullDir + script);
}

module.exports = {
    execScript,
    execShellDirScript,
};
