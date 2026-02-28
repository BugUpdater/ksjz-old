/**
 * 本地图片数据缓存（模块级，跨组件挂载/卸载保持存活）
 * @note <本地图片base64链接, File>
 */
export const localFileData = new Map<string, File>();

export const clearLocalFileData = () => localFileData.clear();
