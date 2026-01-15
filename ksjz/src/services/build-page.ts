import axios, { AxiosError } from 'axios';
import { message } from 'antd';
import { apiClient, type ApiResponse } from "@/utils/axios";

export interface Template {
    id: string
    name: string
    parseId: string
}

export interface TemplateConfig extends Template {
    data: Record<string, Record<string, string | number>>
}

export async function getTemplateList() {
    const response = await apiClient.get<ApiResponse<Template[]>>('/api/page-server/template/list');
    return response.data;
}

export async function getTemplateConfig(id: string) {
    const response = await apiClient.get<ApiResponse<TemplateConfig>>('/api/page-server/template/config', { params: { id } });
    return response.data;
}

export interface Page {
    id: string
    name: string
    title?: string
    tmplId: string
    tmplName: string
    userId: string
    domain?: string
    modified: boolean
}

export interface PageConfig extends Page {
    data: Record<string, Record<string, string | number>>
}

export async function getPageList() {
    const response = await apiClient.get<ApiResponse<Page[]>>('/api/page-server/page/list');
    return response.data;
}

export async function getPageConfig(id: string) {
    const response = await apiClient.get<ApiResponse<PageConfig>>('/api/page-server/page/config', { params: { id } });
    return response.data;
}

export async function createPage(templateId: string) {
    const response = await apiClient.post<ApiResponse<{ id: string }>>('/api/page-server/page/new', { templateId });
    return response.data;
}

export async function deletePage(id: string) {
    const response = await apiClient.post<ApiResponse>('/api/page-server/page/delete', { id });
    return response.data;
}

export interface SetModify {
    type: 'set';
    value: string | number;
}
export interface RemoveModify {
    type: 'remove';
    /**
     * 与已保存配置对比后得到的实际移除值(非当前操作移除的值，当前移除值可能是上一次的草稿)
     */
    value?: string | number;
}

export type Modify = SetModify | RemoveModify;

export type ElementModifys = Record<string, Modify>

export type PageModifys = Record<string, ElementModifys>

export async function savePage(id: string, modifys: PageModifys) {
    const response = await apiClient.post<ApiResponse>('/api/page-server/page/save', { id, modifys });
    return response.data;
}

export async function getPageScript(id: string) {
    const response = await apiClient.get<ApiResponse<{ id: string, script: string }>>('/api/page-server/page/script/query', { params: { id } });
    return response.data;
}

export async function savePageScript(id: string, script: string) {
    const response = await apiClient.post<ApiResponse>('/api/page-server/page/script/save', { id, script });
    return response.data;
}

export interface LogChange {
    elId: string;
    prop: string;
    before: string | number;
    after: string | number;
}

export interface PageLog {
    timestamp: number;
    changes: LogChange[];
}

export async function getPageLog(id: string) {
    const response = await apiClient.get<ApiResponse<{ id: string, logs: PageLog[] }>>('/api/page-server/page/log', { params: { id } });
    return response.data;
}

export interface UploadedFile {
    filename: string;
    originalname: string;
    mimetype: string;
    size: number;
    url: string;
}

export async function uploadFile(file: File) {
    try {
        const formData = new FormData();
        // // In browser, you'd typically get file from input: <input type="file">
        // const blob = new Blob(['file content here'], { type: 'text/plain' });
        // formData.append('file', blob, 'example.txt');
        formData.append('file', file);

        const response = await axios.post<ApiResponse<UploadedFile>>('/api/page-server/file/upload/image', formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            }
        });
        if (!response.data.success) {
            throw new Error(response.data.message)
        }
        return response.data
    } catch (error) {
        console.error('Upload Error:', error);
        const errTips = (error as AxiosError<ApiResponse>).response?.data?.message || (error as Error).message;
        message.warning(errTips || '服务异常')
        return { success: false } as ApiResponse
    }
}
