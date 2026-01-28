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

class PostMessageBridge {
  private handlers: Map<MessageType, MessageHandler[]> = new Map();
  private allowedOrigins: string[];
  private target: Window;

  private handleMessage = this._handleMessage.bind(this);

  constructor(target: Window, allowedOrigins: string[]) {
    this.target = target;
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
        const result = await handler(message, event.origin);

        isAction &&
          this.send(
            {
              type: 'KSJZ_RESULT',
              receivedMessage: message,
              result,
            } as Omit<ResultMessage, 'timestamp'>,
            event.origin,
          );
      } catch (error) {
        console.error('[PostMessageBridge] Error in message handler:', error);

        isAction &&
          this.send(
            {
              type: 'KSJZ_ERROR',
              receivedMessage: message,
              error: String(error) || '未知错误',
            } as Omit<ErrorMessage, 'timestamp'>,
            event.origin,
          );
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

  send<T extends MessageData = MessageData>(
    message: Omit<T, 'timestamp'>,
    targetOrigin?: string,
  ) {
    const timestamp = Date.now();
    const fullMessage: MessageData = {
      ...message,
      timestamp,
    };

    const origin = targetOrigin || this.allowedOrigins[0];

    // 只有 KSJZ_ACTION 类型的消息，需要等待响应
    if (message.type !== 'KSJZ_ACTION') {
      this.target.postMessage(fullMessage, origin);
      return Promise.resolve();
    }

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

      this.target.postMessage(fullMessage, origin);
    });
  }

  destroy() {
    window.removeEventListener('message', this.handleMessage);
    this.handlers.clear();
  }
}

export default PostMessageBridge;
