import { useEffect, useRef, useState } from "react";
import * as monaco from "monaco-editor";

// 以下从官方文档复制的代码会报错: self.MonacoEnvironment.getWorkerUrl is not a function
// 文档: https://github.com/microsoft/monaco-editor/blob/main/docs/integrate-esm.md
// self.MonacoEnvironment = {
//     getWorker: function (workerId, label) {
//         const getWorkerModule = (moduleUrl, label) => {
//             return new Worker(self.MonacoEnvironment.getWorkerUrl(moduleUrl), {
//                 name: label,
//                 type: 'module'
//             });
//         };

//         switch (label) {
//             case 'json':
//                 return getWorkerModule('/monaco-editor/esm/vs/language/json/json.worker?worker', label);
//             case 'css':
//             case 'scss':
//             case 'less':
//                 return getWorkerModule('/monaco-editor/esm/vs/language/css/css.worker?worker', label);
//             case 'html':
//             case 'handlebars':
//             case 'razor':
//                 return getWorkerModule('/monaco-editor/esm/vs/language/html/html.worker?worker', label);
//             case 'typescript':
//             case 'javascript':
//                 return getWorkerModule('/monaco-editor/esm/vs/language/typescript/ts.worker?worker', label);
//             default:
//                 return getWorkerModule('/monaco-editor/esm/vs/editor/editor.worker?worker', label);
//         }
//     }
// };

// https://github.com/microsoft/monaco-editor/pull/5030
// https://stackoverflow.com/questions/78431576/how-to-integrating-monaco-editor-with-vite-vue3-project
// https://github.com/vitejs/vite/discussions/1791#discussioncomment-321046
// https://github.com/microsoft/monaco-editor/issues/4045
// https://github.com/microsoft/monaco-editor/issues/2285
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import JsonWorker from 'monaco-editor/esm/vs/language/json/json.worker?worker'
import CssWorker from 'monaco-editor/esm/vs/language/css/css.worker?worker'
import HtmlWorker from 'monaco-editor/esm/vs/language/html/html.worker?worker'
import TsWorker from 'monaco-editor/esm/vs/language/typescript/ts.worker?worker'

self.MonacoEnvironment = {
    getWorker(_, label) {
        if (label === 'json') {
            return new JsonWorker()
        }
        if (label === 'css' || label === 'scss' || label === 'less') {
            return new CssWorker()
        }
        if (label === 'html' || label === 'handlebars' || label === 'razor') {
            return new HtmlWorker()
        }
        if (label === 'typescript' || label === 'javascript') {
            return new TsWorker()
        }
        return new EditorWorker()
    }
}

export type MonacoEditor = monaco.editor.IStandaloneCodeEditor;
export type MonacoEditorOptions = Partial<monaco.editor.IStandaloneEditorConstructionOptions>;

export function createMonacoEditor(
    el: HTMLElement,
    initialContent: string = '',
    options: MonacoEditorOptions = {}
): MonacoEditor {
    return monaco.editor.create(el, {
        value: initialContent,
        theme: "vs-dark",
        language: "javascript",
        automaticLayout: true,
        // dimension: {
        //     width: 400,
        //     height: 800,
        // },
        ...options,
    });
}

export const useMonacoEditor = (
    containerRef: React.RefObject<HTMLElement | null>,
    initialContent: string = '',
    options: MonacoEditorOptions = {}
) => {
    const editorRef = useRef<MonacoEditor>(null);
    const [content, setContent] = useState(initialContent);

    useEffect(() => {
        if (containerRef.current) {

            const myEditor = createMonacoEditor(containerRef.current, content, options);

            // Listen for content changes and update state
            const disposeable = myEditor.getModel()?.onDidChangeContent(() => {
                const newValue = myEditor.getValue();
                setContent(newValue);
            });

            editorRef.current = myEditor;

            return () => {
                // Dispose of the editor instance and listener when the component unmounts
                disposeable?.dispose();
                myEditor.dispose();
            };
        }
    }, []);

    const setEditorContent = (newContent: string) => {
        if (editorRef.current) {
            editorRef.current.setValue(newContent);
        }
    };

    return [
        content,
        setEditorContent,
        editorRef,
    ] as const;
}
