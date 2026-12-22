import { invoke, isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
export const win = isTauri() ? getCurrentWindow() : null;
export function blank() {
  return {
    id: crypto.randomUUID(),
    title: "",
    body: "",
    ink: [],
    time: Date.now(),
  };
}
export function welcome() {
  const note = blank();
  note.title = "Welcome to Margin";
  note.body =
    "A place for quick thoughts, lists and sketches.\n\nTry circling a word with the pen, or draw anywhere below.\nSwitch back to the text tool to keep writing.\n\nA few shortcuts\n\nCtrl + N      Start a new note\nCtrl + B      Hide or show your notes\nCtrl + S      Save now";
  note.ink = [
    { d: "M 3 30 Q 123 23 241 30 T 347 29", width: 2.4, color: "#ffbe72" },
    {
      d: "M 240 59 C 180 49 182 91 224 88 C 280 87 263 55 224 58",
      width: 2.4,
      color: "#ffbe72",
    },
  ];
  return note;
}
export async function load() {
  const rows = win
    ? await invoke("notes")
    : JSON.parse(localStorage.library || "[]");
  return rows.map((row) => JSON.parse(row)).sort((a, b) => b.time - a.time);
}
let pending = Promise.resolve();
export function persist(note, remove = false) {
  const id = note.id,
    data = remove ? null : JSON.stringify(note);
  const operation = pending.then(async () => {
    if (win) return invoke("write_note", { id, data });
    const rows = JSON.parse(localStorage.library || "[]").filter(
      (row) => JSON.parse(row).id !== id,
    );
    if (data) rows.unshift(data);
    localStorage.library = JSON.stringify(rows);
  });
  pending = operation.catch(() => {});
  return operation;
}
