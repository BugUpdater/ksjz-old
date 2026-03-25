const { domainPathResolve, CERTBOT_WEBROOT_PATH } = require('./path');
const { isValidFile, writeFile } = require('./file');
const { execScript } = require('./shell');

function existDomainNginxConf(domain) {
    const { domainNginxConf } = domainPathResolve(domain);
    return isValidFile(domainNginxConf)
}

/**
 * @param {string} domain
 */
function createDomainNginxConf(domain) {
    const { domainSiteDir, domainNginxConf } = domainPathResolve(domain);
    const content = `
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
    set $root ${domainSiteDir};
    if (-d ${domainSiteDir}/$lang) {
        set $root ${domainSiteDir}/$lang;
    }
    root $root;

    # common conf
    include /etc/nginx/site-base-conf/common.d/*.conf;
}
`;

    writeFile(domainNginxConf, content);
}

/**
 * @param {string} domain
 */
async function createDomainCert(domain) {
    try {
        // --noninteractive
        const script = `certbot certonly --webroot --webroot-path ${CERTBOT_WEBROOT_PATH} --staging -d ${domain} -d cn.${domain} -d en.${domain}`;
        console.log('【script】:', script)
        const { stdout, stderr } = await execScript(script);
        const output = stdout + stderr; // certbot 部分输出在 stderr
        console.log('【stdout】:', stdout)
        console.log('【stderr】:', stderr)

        if (output.includes('Successfully received certificate')) {
            console.log('createDomainCert: 证书申请成功');
            return true;
        } else {
            console.log('createDomainCert: 证书申请失败');
            return false;
        }

    } catch ({ error, stderr }) {
        console.log('【error】:', error.message)
        console.log('【stderr】:', stderr)
        console.error('createDomainCert: 执行失败:', stderr || error.message);
        return false;
    }
}

module.exports = {
    existDomainNginxConf,
    createDomainNginxConf,
    createDomainCert,
};
