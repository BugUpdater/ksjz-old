import { createContext, useContext } from 'react';
import type { ResultMessage } from '@/utils/messageHandler';

export interface IConfigContext {
  getModuleConfig: (moduleKey: string) => Promise<any>;
  setModuleConfig: (
    moduleKey: string,
    moduleConfig: Record<string, any>,
  ) => Promise<void | ResultMessage<any>>;
}

export const ConfigContext = createContext<IConfigContext>(
  {} as IConfigContext,
);

export const useConfigContext = () => useContext(ConfigContext);
