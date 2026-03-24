const path = require('path');
const { isValidFile, isValidDirectory, expandHome, writeFile } = require('./file');

function getDomainNginxConfPath(domain) {
    const confDir = '/etc/nginx/conf.d';
    const dirFallbackWithHome = isValidDirectory(confDir) ? confDir : expandHome('~');
    return path.join(dirFallbackWithHome, `${domain}.conf`)
}

function existDomainNginxConf(domain) {
    const path = getDomainNginxConfPath(domain);
    return isValidFile(path)
}

/**
 * @param {string} domain
 */
function createDomainNginxConf(domain) {
    const path = getDomainNginxConfPath(domain);
    const conf = `
server {
    listen 80;
    server_name ${domain} *.${domain};

    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name ~^(www\\.)?((?<lang>.+)\\.)?${domain.replace(/\./g, '\\.')}$;

    ssl_certificate /etc/letsencrypt/live/${domain}/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/${domain}/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # root 目录设置: 确保多语言目录存在时才指向多语言子目录，否则保持主目录
    set $root /sites/${domain};
    if (-d /sites/${domain}/$lang) {
        set $root /sites/${domain}/$lang;
    }
    root $root;

    # common conf
    include /etc/nginx/site-base-conf/common.d/*.conf;
}
`;

    writeFile(path, conf);
}

function createDomainCert(domain) {
    // const 
}

module.exports = {
    getDomainNginxConfPath,
    existDomainNginxConf,
    createDomainNginxConf,
    createDomainCert,
};
