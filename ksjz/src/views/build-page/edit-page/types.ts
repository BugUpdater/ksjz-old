export interface ElementInfo<T = HTMLElement> {
  id: string;
  el: T;
  type: 'img' | 'txt' | 'link';
  operating?: boolean;
  waitDeleteAfterOperate?: boolean;
  cardIndexWhenOperate?: number;
}

export type ModuleType = 'video-glightbox';
export type ModuleKey = `${ModuleType}__${string}`;

export type ModuleConfig<T extends Record<string, any> = object> = {
  // ---- common keys ----
  /**
   * 模块唯一标识，格式: 模块类型__唯一id
   */
  moduleKey: ModuleKey;
  /**
   * 是否移除该模块
   */
  remove?: boolean;
} & {
  // ---- component prop keys ----
  /**
   * 模块配置项
   */
  [P in keyof T]: T[P];
};

export type RenderData = Record<ModuleKey, ModuleConfig>;

export interface ModuleProps<C extends ModuleConfig = ModuleConfig> {
  config: C;
  updateConfig: <T = C>(newConfig: Partial<T>) => Promise<void>;
}
