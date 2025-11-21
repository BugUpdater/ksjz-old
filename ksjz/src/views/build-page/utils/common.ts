export const isDev = process.env.NODE_ENV === 'development'

// dev edit-page
export const devPageId = getPageId(import.meta.env.VITE_LOCAL_TEST_PAGE)
export const devEditPagePath = `/build-page/edit-page?id=${devPageId}`

export function getPageId(url: string = window.location.href) {
    const urlObj = new URL(url || '', window.location.href)
    const [, idFromDomain] = /^page-([^.]+)/.exec(urlObj.hostname) || []
    const idFromQuery = urlObj.searchParams.get('id')
    return idFromDomain || idFromQuery || ''
}
