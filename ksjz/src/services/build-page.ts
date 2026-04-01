import axios, { AxiosError } from 'axios';
import { message } from 'antd';
import { apiClient, type ApiResponse } from '@/utils/axios';
import type {
  PageBaseConfig,
  PageConfig,
  TmplBaseConfig,
  TmplConfig,
  PageModifys,
  PageType,
} from '@build-page/types';

export async function getTemplateList() {
  const response = await apiClient.get<ApiResponse<TmplBaseConfig[]>>(
    '/api/page-server/template/list',
  );
  return response.data;
}

export async function getTemplateConfig(id: string) {
  const response = await apiClient.get<ApiResponse<TmplConfig>>(
    '/api/page-server/template/config',
    { params: { id } },
  );
  return response.data;
}

export async function getPageList() {
  const response = await apiClient.get<ApiResponse<PageBaseConfig[]>>(
    '/api/page-server/page/list',
  );
  return response.data;
}

export async function getPageConfig(id: string) {
  const response = await apiClient.get<ApiResponse<PageConfig>>(
    '/api/page-server/page/config',
    { params: { id } },
  );
  return response.data;
}

export async function createPage(templateId: string) {
  const response = await apiClient.post<ApiResponse<{ id: string }>>(
    '/api/page-server/page/new',
    { templateId },
  );
  return response.data;
}

export async function deletePage(id: string) {
  const response = await apiClient.post<ApiResponse>(
    '/api/page-server/page/delete',
    { id },
  );
  return response.data;
}

export async function savePage(id: string, modifys: PageModifys) {
  const response = await apiClient.post<ApiResponse>(
    '/api/page-server/page/save',
    { id, modifys },
  );
  return response.data;
}

export async function getPageScript(id: string) {
  const response = await apiClient.get<
    ApiResponse<{ id: string; script: string }>
  >('/api/page-server/script/query', { params: { id } });
  return response.data;
}

export async function savePageScript(id: string, script: string) {
  const response = await apiClient.post<ApiResponse>(
    '/api/page-server/script/save',
    { id, script },
  );
  return response.data;
}

export interface BindDomainInfo {
  domain: string;
  pageId: string;
}

export async function bindDomain(data: BindDomainInfo) {
  const response = await apiClient.post<ApiResponse>(
    '/api/page-server/page/domain/bind',
    data,
    { timeout: 30000 },
  );
  return response.data;
}

export async function unbindDomain(domain: string) {
  const response = await apiClient.post<ApiResponse>(
    '/api/page-server/page/domain/unbind',
    { domain },
  );
  return response.data;
}

export async function checkDomain(domain: string) {
  const response = await apiClient.get<ApiResponse<boolean>>(
    '/api/page-server/page/domain/check',
    { params: { domain } },
  );
  return response.data;
}

export async function getDomainRelatedPage(domain: string) {
  const response = await apiClient.get<ApiResponse<PageBaseConfig | null>>(
    '/api/page-server/page/domain/relatedPage',
    { params: { domain } },
  );
  return response.data;
}

export interface LogChange {
  pageType: PageType;
  moduleKey: string;
  prop: string;
  before: any;
  after: any;
}

export interface PageLog {
  timestamp: number;
  changes: LogChange[];
}

export async function getPageLog(id: string) {
  const response = await apiClient.get<
    ApiResponse<{ id: string; logs: PageLog[] }>
  >('/api/page-server/page/log', { params: { id } });
  return response.data;
}

export interface UploadedFile {
  filename: string;
  originalname: string;
  mimetype: string;
  size: number;
  url: string;
}

/**
 * 上传文件（图片/视频/文档）
 * @param file 文件数据
 * @param type 可选，不传默认走通用上传接口，传了相应接口会校验类型
 */
async function uploadFile(file: File, type?: 'image' | 'video' | 'document') {
  try {
    const formData = new FormData();
    // In browser, you'd typically get file from input: <input type="file">
    // const blob = new Blob(['file content here'], { type: 'text/plain' });
    // formData.append('file', blob, 'example.txt');
    formData.append('file', file);

    let endpoint = '/api/page-server/file/upload';
    if (type) {
      endpoint += `/${type}`;
    }

    const response = await axios.post<ApiResponse<UploadedFile>>(
      endpoint,
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
    if (!response.data.success) {
      throw new Error(response.data.message);
    }
    return response.data;
  } catch (error) {
    console.error('Upload Error:', error);
    const errTips =
      (error as AxiosError<ApiResponse>).response?.data?.message ||
      (error as Error).message;
    message.warning(errTips || '服务异常');
    return { success: false } as ApiResponse;
  }
}

export function uploadImage(file: File) {
  return uploadFile(file, 'image');
}

export function uploadVideo(file: File) {
  return uploadFile(file, 'video');
}

export function uploadDocument(file: File) {
  return uploadFile(file, 'document');
}
