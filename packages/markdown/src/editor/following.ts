import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { type EditorView, ViewPlugin } from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import {
  autolinkTextOf,
  autolinkUrl,
  destinationOf,
  referencesOf,
  targetOf,
} from "@starlight/markdown-syntax";
import { isOnEmbedControls } from "./embeds/index.ts";
import { hostedLinkAt, selectedLinkOf } from "./hosted-links.ts";

const FOLLOWING = "data-following-links";
const URL_OWNERS = new Set(["Link", "Image", "Autolink"]);
const MAC = navigator.platform.startsWith("Mac");

const modified = (event: MouseEvent | KeyboardEvent) => (MAC ? event.metaKey : event.ctrlKey);

const destinationAt = (state: EditorState, pos: number, side: -1 | 1) => {
  const tree = syntaxTree(state);
  let bareUrl: string | undefined;
  for (let node: SyntaxNode | null = tree.resolve(pos, side); node; node = node.parent) {
    switch (node.name) {
      case "Link":
      case "Image": {
        const text = state.doc.toString();
        return targetOf(node, text, referencesOf(tree, text))?.url ?? bareUrl;
      }
      case "Autolink":
        return autolinkUrl(autolinkTextOf(node, state.doc.toString()));
      case "URL": {
        const parent = node.parent?.name ?? "";
        const url = state.sliceDoc(node.from, node.to);
        if (parent === "LinkReference") return destinationOf(url);
        bareUrl = autolinkUrl(url);
        if (!URL_OWNERS.has(parent)) return bareUrl;
      }
    }
  }
  return undefined;
};

const pointedDestination = (view: EditorView, { target, clientX: x, clientY: y }: MouseEvent) => {
  if (isOnEmbedControls(target)) return undefined;
  const hosted = target instanceof Element && hostedLinkAt(view.state, target);
  if (hosted) return hosted.url;
  const hit = view.posAndSideAtCoords({ x, y });
  const caret = hit && view.coordsAtPos(hit.pos, hit.assoc);
  if (!hit || !caret) return undefined;
  const beside = hit.assoc === 1 ? x >= caret.left : x <= caret.right;
  return beside ? destinationAt(view.state, hit.pos, hit.assoc) : undefined;
};

const followed = (view: EditorView, event: MouseEvent) =>
  event.button === 0 && modified(event) ? pointedDestination(view, event) : undefined;

const focusedDestination = (view: EditorView, { target }: KeyboardEvent) => {
  const hosted = target instanceof Element && hostedLinkAt(view.state, target);
  return (hosted || selectedLinkOf(view))?.url;
};

export const followingLinks = (follow: (url: string) => void) =>
  ViewPlugin.define((view) => {
    const reveal = (event: KeyboardEvent) => view.dom.toggleAttribute(FOLLOWING, modified(event));
    const conceal = () => view.dom.removeAttribute(FOLLOWING);
    const press = (event: MouseEvent) => {
      if (followed(view, event) !== undefined) event.preventDefault();
    };
    const open = (event: Event, url: string | undefined) => {
      if (url === undefined) return;
      event.preventDefault();
      follow(url);
    };
    const click = (event: MouseEvent) => open(event, followed(view, event));
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Enter" && modified(event)) open(event, focusedDestination(view, event));
    };
    view.contentDOM.addEventListener("mousedown", press, true);
    view.contentDOM.addEventListener("click", click, true);
    view.contentDOM.addEventListener("keydown", keydown, true);
    window.addEventListener("keydown", reveal);
    window.addEventListener("keyup", reveal);
    window.addEventListener("blur", conceal);
    return {
      destroy: () => {
        view.contentDOM.removeEventListener("mousedown", press, true);
        view.contentDOM.removeEventListener("click", click, true);
        view.contentDOM.removeEventListener("keydown", keydown, true);
        window.removeEventListener("keydown", reveal);
        window.removeEventListener("keyup", reveal);
        window.removeEventListener("blur", conceal);
      },
    };
  });
