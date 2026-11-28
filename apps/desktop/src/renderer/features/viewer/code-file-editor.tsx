import { CodeEditor, type CodeEditorProps } from "@starlight/editor/code";
import { useFind } from "#renderer/features/editor/find.tsx";

export { preloadLanguage } from "@starlight/editor/code";

export const CodeFileEditor = (props: Omit<CodeEditorProps, "extensions">) => {
  const find = useFind();
  return (
    <>
      <CodeEditor {...props} extensions={find.extension} />
      {find.element}
    </>
  );
};
