import { cloneDeep } from 'lodash-es';
import { recurseConvertObject } from '@/views/build-page/utils/common';
import { blobUrlToArrayBuffer, isBlobUrl } from '@/views/build-page/utils/url';

const TYPE_PREFIX = 'KSJZ';

export const MESSAGE_TYPES = [
  `${TYPE_PREFIX}_READY`,
  // action 与 result/error 一一对应
  `${TYPE_PREFIX}_ACTION`,
  `${TYPE_PREFIX}_RESULT`,
  `${TYPE_PREFIX}_ERROR`,
] as const;

export type MessageType = (typeof MESSAGE_TYPES)[number];

export interface BaseMessage {
  type: MessageType;
  timestamp: number;
}

export interface ActionMessage extends BaseMessage {
  type: 'KSJZ_ACTION';
  actionType: string;
  payload?: any;
}

export interface MessageResult<T = any> {
  sendResult: true;
  data?: T;
  error?: boolean;
  errMsg?: string;
}

export interface ResultMessage<T = any> extends BaseMessage {
  type: 'KSJZ_RESULT';
  receivedMessage: ActionMessage;
  result: T;
}

export interface ErrorMessage extends BaseMessage {
  type: 'KSJZ_ERROR';
  receivedMessage: ActionMessage;
  error: string;
}

export type MessageData =
  | BaseMessage
  | ActionMessage
  | ResultMessage
  | ErrorMessage;

export type MessageHandler<D extends MessageData = MessageData, T = any> = (
  data: D,
  origin: string,
) => T | Promise<T>;

export interface MessageBridgeOptions {
  /**
   * 是否自动将跨域的 Blob URL 转换为 ArrayBuffer 对象后发送，接收方开启时会自动将 ArrayBuffer 转为新的 Blob URL，默认为 true
   */
  autoCrossDomainBlobUrl?: boolean;
}

const DEFAULT_OPTIONS: MessageBridgeOptions = {
  autoCrossDomainBlobUrl: true,
};

async function blobUrlToBuffer(obj: any) {
  const buffers: ArrayBuffer[] = [];
  await recurseConvertObject(obj, {
    convertCase: (_key, value) => typeof value === 'string' && isBlobUrl(value),
    valueConverter: (value) => blobUrlToArrayBuffer(value),
    afterValues: buffers,
  });
  return buffers;
}

async function bufferToBlobUrl(obj: any) {
  await recurseConvertObject(obj, {
    convertCase: (_key, value) => value instanceof ArrayBuffer,
    valueConverter: (value) => URL.createObjectURL(new Blob([value])),
  });
}

class PostMessageBridge {
  private handlers: Map<MessageType, MessageHandler[]> = new Map();
  private allowedOrigins: string[];
  private target: Window;
  private options: MessageBridgeOptions;

  private handleMessage = this._handleMessage.bind(this);

  constructor(
    target: Window,
    allowedOrigins: string[],
    options?: MessageBridgeOptions,
  ) {
    this.target = target;
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.allowedOrigins = allowedOrigins;
    this.init();
  }

  private init() {
    window.addEventListener('message', this.handleMessage);
  }

  private _handleMessage(event: MessageEvent<MessageData>) {
    // Verify origin
    if (!this.allowedOrigins.includes(event.origin)) {
      return;
    }

    // Verify data
    if (
      typeof event.data !== 'object' ||
      event.data === null ||
      !MESSAGE_TYPES.includes(event.data.type)
    ) {
      return;
    }

    const message = event.data;
    const isAction = message.type === 'KSJZ_ACTION';

    const handlers = this.handlers.get(message.type) || [];

    handlers.forEach(async (handler) => {
      try {
        const { autoCrossDomainBlobUrl } = this.options;
        if (autoCrossDomainBlobUrl && event.origin !== location.origin) {
          await bufferToBlobUrl(message);
        }

        const result = await handler(message, event.origin);

        isAction &&
          (await this.send(
            {
              type: 'KSJZ_RESULT',
              receivedMessage: message,
              result,
            } as Omit<ResultMessage, 'timestamp'>,
            event.origin,
          ));
      } catch (error) {
        console.error('[PostMessageBridge] Error in message handler:', error);

        isAction &&
          (await this.send(
            {
              type: 'KSJZ_ERROR',
              receivedMessage: message,
              error: String(error) || '未知错误',
            } as Omit<ErrorMessage, 'timestamp'>,
            event.origin,
          ));
      }
    });
  }

  /**
   * 注册消息处理函数
   * @note 回调函数返回 Promise.reject 时，会发送 KSJZ_ERROR 消息，否则返回数据作为 KSJZ_RESULT 消息的结果
   */
  on<D extends MessageData = MessageData, T = any>(
    type: MessageType,
    handler: MessageHandler<D, T>,
  ) {
    if (!this.handlers.has(type)) {
      this.handlers.set(type, []);
    }
    const handlers = this.handlers.get(type)! as MessageHandler<D, T>[];
    if (handlers.includes(handler)) {
      return this;
    }
    if (type === 'KSJZ_ACTION' && handlers.length > 0) {
      console.error(
        '[PostMessageBridge] 为保证 KSJZ_ACTION 类型发送后能获得单一结果作为 Promise值，KSJZ_ACTION 类型不允许重复监听.',
      );
      return this;
    }
    handlers.push(handler);
    return this;
  }

  off(type: MessageType, handler: MessageHandler) {
    const handlers = this.handlers.get(type);
    if (handlers) {
      const index = handlers.indexOf(handler);
      if (index > -1) {
        handlers.splice(index, 1);
      }
    }
    return this;
  }

  async send<T extends MessageData = MessageData>(
    message: Omit<T, 'timestamp'>,
    targetOrigin?: string,
  ) {
    const timestamp = Date.now();
    const fullMessage: MessageData = {
      // 后续 blobUrlToBuffer 等操作会直接对 message 修改，会影响数据源，需要 clone
      ...cloneDeep(message),
      timestamp,
    };

    const origin = targetOrigin || this.allowedOrigins[0];

    // 只有 KSJZ_ACTION 类型的消息，需要等待响应
    if (message.type !== 'KSJZ_ACTION') {
      this.target.postMessage(fullMessage, origin);
      return Promise.resolve();
    }

    const { autoCrossDomainBlobUrl } = this.options;
    const buffers =
      autoCrossDomainBlobUrl && origin !== location.origin
        ? await blobUrlToBuffer((fullMessage as ActionMessage).payload)
        : [];

    // 通过 timestamp 判断是否为对应的响应
    const isCurrentResponse = (data: MessageData) => {
      return (
        (data as ResultMessage | ErrorMessage)?.receivedMessage?.timestamp ===
        timestamp
      );
    };

    return new Promise<ResultMessage>((resolve, reject) => {
      const resultHandler: MessageHandler = (data) => {
        if (!isCurrentResponse(data)) {
          return;
        }
        this.off('KSJZ_RESULT', resultHandler);
        this.off('KSJZ_ERROR', errorHandler);

        resolve(data as ResultMessage);
      };

      const errorHandler: MessageHandler = (data) => {
        if (!isCurrentResponse(data)) {
          return;
        }
        this.off('KSJZ_RESULT', resultHandler);
        this.off('KSJZ_ERROR', errorHandler);

        reject(new Error((data as ErrorMessage).error));
      };

      this.on('KSJZ_RESULT', resultHandler);
      this.on('KSJZ_ERROR', errorHandler);

      this.target.postMessage(fullMessage, origin, buffers);
    });
  }

  destroy() {
    window.removeEventListener('message', this.handleMessage);
    this.handlers.clear();
  }
}

export default PostMessageBridge;
