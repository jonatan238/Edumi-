import { isTauri } from "./backend";
import { invoke } from "@tauri-apps/api/core";

/** Diálogo nativo para elegir un archivo de texto (CSV o JSON). Devuelve null si se cancela. */
export async function pickTextFile(extensions: string[]): Promise<{ name: string; text: string } | null> {
  if (isTauri()) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const path = await open({ multiple: false, directory: false, filters: [{ name: "Archivos", extensions }] });
    if (typeof path !== "string") return null;
    const text = await invoke<string>("read_text_file", { path });
    return { name: path.split(/[\/]/).pop() ?? path, text };
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = extensions.map((e) => `.${e}`).join(",");
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      resolve({ name: file.name, text: await file.text() });
    };
    input.click();
  });
}

/** Diálogo nativo para guardar texto (CSV o JSON). Devuelve la ruta o null si se cancela. */
export async function saveTextFile(defaultName: string, extension: string, content: string): Promise<string | null> {
  if (isTauri()) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    const path = await save({ defaultPath: defaultName, filters: [{ name: extension.toUpperCase(), extensions: [extension] }] });
    if (!path) return null;
    await invoke("write_text_file", { path, content });
    return path;
  }
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = defaultName;
  a.click();
  URL.revokeObjectURL(url);
  return defaultName;
}

/** Diálogo nativo para elegir cualquier archivo (Biblioteca). Devuelve la ruta o null si se cancela. */
export async function pickAnyFilePath(): Promise<string | null> {
  if (!isTauri()) return null;
  const { open } = await import("@tauri-apps/plugin-dialog");
  const path = await open({ multiple: false, directory: false });
  return typeof path === "string" ? path : null;
}

/** Copia un archivo a la carpeta administrada de la app y devuelve la nueva ruta. */
export async function importManagedFile(source: string): Promise<string> {
  return invoke<string>("import_file", { source });
}

export async function openResource(path: string): Promise<void> {
  await invoke("open_resource", { path });
}
