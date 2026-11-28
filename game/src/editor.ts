// The code editor: CodeMirror 6 with Python highlighting, plus two line markers driven by the
// game: the line running in the current animation frame, and the line an error points at.
import { python } from "@codemirror/lang-python";
import { indentUnit } from "@codemirror/language";
import { Compartment, EditorState, type Range, StateEffect, StateField, type Extension } from "@codemirror/state";
import { Decoration, EditorView, keymap } from "@codemirror/view";
import { basicSetup } from "codemirror";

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
