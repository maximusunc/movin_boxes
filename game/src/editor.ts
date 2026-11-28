// The code editor: CodeMirror 6 with Python highlighting, plus two line markers driven by the
// game: the line running in the current animation frame, and the line an error points at.
import { python } from "@codemirror/lang-python";
import { HighlightStyle, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState, type Range, StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, keymap } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { basicSetup } from "codemirror";

// Python colors from the Floor Tape code tokens, so both shifts work.
const floorTapeHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword, t.bool, t.null, t.self], color: "var(--code-keyword)" },
  { tag: [t.number, t.string, t.special(t.string), t.literal], color: "var(--code-number)" },
  { tag: [t.comment, t.lineComment], color: "var(--code-comment)", fontStyle: "italic" },
  { tag: [t.function(t.definition(t.variableName)), t.definition(t.className)], color: "var(--ink)", fontWeight: "700" },
  { tag: [t.variableName, t.propertyName, t.operator, t.punctuation, t.bracket], color: "var(--ink)" }
]);

type Marks = { running: number | null; error: number | null };
const setMarks = StateEffect.define<Partial<Marks>>();

const runningLine = Decoration.line({ class: "cm-running-line" });
const errorLine = Decoration.line({ class: "cm-error-line" });

const marksField = StateField.define<Marks>({
  create: () => ({ running: null, error: null }),
  update(value, tr) {
    for (const e of tr.effects) if (e.is(setMarks)) value = { ...value, ...e.value };
    if (tr.docChanged) value = { running: null, error: null };
    return value;
  },
  provide: f => EditorView.decorations.from(f, m => (view => {
    const doc = view.state.doc, ranges: Range<Decoration>[] = [];
    const add = (line: number | null, deco: Decoration) => {
      if (line !== null && line >= 1 && line <= doc.lines) ranges.push(deco.range(doc.line(line).from));
    };
    add(m.error, errorLine);
    add(m.running, runningLine);
    return Decoration.set(ranges, true);
  }))
});

export interface CodeEditor {
  readonly view: EditorView;
  getCode(): string;
  setCode(code: string): void;
  markRunning(line: number | null): void;
  markError(line: number | null): void;
  setReadOnly(readOnly: boolean): void;
}

export function createEditor(parent: HTMLElement, code: string, opts: { onChange(code: string): void; onRun(): void }): CodeEditor {
  const readOnly = new Compartment();
  const extensions: Extension[] = [
    basicSetup,
    readOnly.of([]),
    python(),
    syntaxHighlighting(floorTapeHighlight),
    indentUnit.of("    "),
    EditorState.tabSize.of(4),
    marksField,
    keymap.of([{ key: "Mod-Enter", run: () => { opts.onRun(); return true; } }]),
    EditorView.updateListener.of(u => { if (u.docChanged) opts.onChange(u.state.doc.toString()); }),
    EditorView.contentAttributes.of({ "aria-label": "Python code editor" })
  ];
  const view = new EditorView({ parent, state: EditorState.create({ doc: code, extensions }) });
  let last: Marks = { running: null, error: null };
  const mark = (m: Partial<Marks>) => {
    const next = { ...last, ...m };
    if (next.running === last.running && next.error === last.error) return;
    last = next;
    view.dispatch({ effects: setMarks.of(m) });
    const line = m.running ?? m.error;
    if (line && line <= view.state.doc.lines) view.dispatch({ effects: EditorView.scrollIntoView(view.state.doc.line(line).from, { y: "nearest" }) });
  };
  return {
    view,
    getCode: () => view.state.doc.toString(),
    setCode(code) { view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: code } }); },
    markRunning: line => mark({ running: line }),
    markError: line => mark({ error: line }),
    setReadOnly(on) {
      // readOnly blocks changes; editable: false also takes away the caret and contenteditable.
      // CodeMirror owns the editor's class list, so the "locked" class goes through it too.
      view.dispatch({ effects: readOnly.reconfigure(on ? [EditorState.readOnly.of(true), EditorView.editable.of(false), EditorView.editorAttributes.of({ class: "locked" })] : []) });
    }
  };
}
