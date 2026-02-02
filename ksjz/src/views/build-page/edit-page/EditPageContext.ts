import { createContext, useContext } from 'react';
import type { ModuleConfig, RenderData } from '@build-page/edit-page/types';

export interface IEditPageContext {
  pageId: string;
  pageUrl: string;
  renderData: RenderData;
  handleModuleConfigChange: <T extends ModuleConfig = ModuleConfig>(
    moduleKey: string,
    moduleConfig: T,
  ) => Promise<void>;
  handleElPageConfigChange: (
    id: string,
    elPageConfig: Record<string, any>,
  ) => void;
  handleSavePage: (elId?: string) => Promise<void>;
}

export const EditPageContext = createContext<IEditPageContext>(
  {} as IEditPageContext,
);

export const useEditPageContext = () => useContext(EditPageContext);
