import type { JsonValue } from "@bufbuild/protobuf";
import { Prec } from "@codemirror/state";
import { keymap } from "@codemirror/view";

export const INVOKE_FUNCTION_MODAL_BODY_HEIGHT = 400;
export const INVOKE_FUNCTION_MODAL_ICON_SIZE = 20;

export const INVOKE_FUNCTION_MODAL_LOOKUP_DELAY_MS = 500;

export const INVOKE_FUNCTION_MODAL_HOT_KEYS = ["mod", "enter"];

export const INVOKE_FUNCTION_MODAL_EDITOR_EXTENSIONS = [
  Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => true }])),
];

export const INVOKE_FUNCTION_MODAL_DEFAULT_INPUT: JsonValue = {};
