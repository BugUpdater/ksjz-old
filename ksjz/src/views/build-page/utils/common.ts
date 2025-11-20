export function getPageId(url: string = window.location.href) {
    const urlObj = new URL(url || '', window.location.href)
    const [, idFromDomain] = /^page-([^.]+)/.exec(urlObj.hostname) || []
    const idFromQuery = urlObj.searchParams.get('id')
    return idFromDomain || idFromQuery || ''
}
