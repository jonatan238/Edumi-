import { call, isTauri } from "./backend";

/** Nombre para saludar: la cuenta de Windows con la primera letra en mayúscula, o null si no hay nombre. */
export function displayName(raw: string): string | null {
  const name = raw.trim();
  if (!name) return null;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Lee la cuenta de Windows con la que se abrió Edumi. En el navegador no hay cuenta: devuelve null. */
export async function windowsUserName(): Promise<string | null> {
  if (!isTauri()) return null;
  try {
    return displayName(await call<string>("windows_user_name"));
  } catch {
    return null;
  }
}
