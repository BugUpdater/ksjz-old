import axios, { AxiosError } from 'axios';
import { message } from 'antd';
import { apiClient, type ApiResponse } from "@/utils/axios";

export interface Template {
    id: string
}

export async function getTemplateList() {
    const response = await apiClient.get<ApiResponse<Template[]>>('/api/page-server/template/list');
    return response.data;
}

export async function postRequest(data: { d: number }) {
    const response = await apiClient.post<ApiResponse<number>>('/posts', data);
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

        const response = await axios.post<ApiResponse<UploadedFile>>('/api/page-server/file/upload', formData, {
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
