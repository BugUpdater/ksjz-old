import { message } from 'antd';
import axios, {
  type AxiosInstance,
  AxiosError,
  type AxiosResponse,
} from 'axios';

interface ApiResponse<T = undefined> {
  success: boolean;
  data: T;
  message: string;
}

// Create axios instance with default config
const apiClient: AxiosInstance = axios.create({
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - runs before request is sent
apiClient.interceptors.request.use(
  (config) => {
    // console.log(`Making ${config.method?.toUpperCase()} request to: ${config.url}`);
    // Add auth token if available
    // const token: string = 'your-auth-token';
    // if (token && config.headers) {
    //   config.headers.Authorization = `Bearer ${token}`;
    // }
    return config;
  },
  (error: AxiosError) => {
    console.error('Request error:', error);
    return Promise.reject(error);
  },
);

// Response interceptor - runs after response is received
apiClient.interceptors.response.use(
  (response) => {
    // console.log(`Response received:`, response.status);
    const { data } = response;
    if (!data.success) {
      message.warning(data.message || '服务异常');
    }
    return response;
  },
  (error: AxiosError) => {
    // if (error.response) {
    //   console.error('Response error:', error.response.status);
    // } else if (error.request) {
    //   console.error('No response received');
    // } else {
    //   console.error('Error:', error.message);
    // }

    message.warning(error.message || '服务异常');
    // 统一不抛出异常
    // return Promise.reject(error);
    return { data: { success: false } } as AxiosResponse<ApiResponse>;
  },
);

export { apiClient };

export type { ApiResponse };
