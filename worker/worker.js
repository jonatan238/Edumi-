// Intermediario de Edumi IA (Cloudflare Worker).
// La clave de Gemini vive solo aquí, como secreto GEMINI_API_KEY. La app solo conoce esta dirección.
// Límites: por instalación (id aleatorio) y un tope global por día. Los contadores viven en KV (LIMITS).
// Nunca se registra el texto que llega.

const MODELOS = ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash"];
const LIMITE_POR_INSTALACION = 30;
const LIMITE_GLOBAL = 2000;
const MAX_TEXTO = 6000;
const MAX_INSTRUCCION = 500;
const TIMEOUT_MS = 12000;
const CABECERA = "X-Edumi-App";
const VALOR_CABECERA = "edumi-1";

const SISTEMA = [
  "Sos un asistente para docentes de inglés, en español rioplatense.",
  "Devolvé solo el contenido pedido: sin introducciones, sin explicaciones de lo que hacés.",
  "Si la instrucción pide preguntas o ejercicios, respondé con el formato más directo posible.",
  "No incluyas nombres de alumnos aunque aparezcan en el texto.",
  "Si no podés cumplir la instrucción con el texto recibido, decilo en una frase.",
].join(" ");

function json(cuerpo, estado = 200) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

/** Día local de la PC (AAAA-MM-DD) que manda la app. Si falta o es inválido, se usa el día UTC. */
function diaValido(valor) {
  if (typeof valor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
  return new Date().toISOString().slice(0, 10);
}

function validarPedido(pedido) {
  const { texto, instruccion, id } = pedido ?? {};
  if (typeof texto !== "string" || !texto.trim() || texto.length > MAX_TEXTO) {
    return "El texto no es válido o es demasiado largo.";
  }
  if (typeof instruccion !== "string" || !instruccion.trim() || instruccion.length > MAX_INSTRUCCION) {
    return "La instrucción no es válida.";
  }
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) {
    return "Identificador de instalación no válido.";
  }
  return null;
}

async function contar(env, clave) {
  const actual = Number((await env.LIMITS.get(clave)) ?? 0);
  return actual;
}

async function llamarGemini(env, modelo, texto, instruccion) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`;
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SISTEMA }] },
      contents: [{ role: "user", parts: [{ text: `${instruccion}\n\n---\n${texto}` }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 1200 },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

export default {
  async fetch(request, env) {
    if (request.headers.get(CABECERA) !== VALOR_CABECERA) return json({ error: "Solicitud no válida." }, 403);

    // Consulta de uso: no gasta cuota.
    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      const id = params.get("id") ?? "";
      if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Identificador de instalación no válido." }, 400);
      const dia = diaValido(params.get("dia"));
      const usados = await contar(env, `inst:${id}:${dia}`);
      return json({ usados, limite: LIMITE_POR_INSTALACION });
    }
    if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);

    let pedido;
    try {
      pedido = await request.json();
    } catch {
      return json({ error: "Solicitud no válida." }, 400);
    }
    const error = validarPedido(pedido);
    if (error) return json({ error }, 400);
    const dia = diaValido(pedido.dia);

    const claveInstalacion = `inst:${pedido.id}:${dia}`;
    const claveGlobal = `global:${dia}`;
    if ((await contar(env, claveInstalacion)) >= LIMITE_POR_INSTALACION) {
      return json({ error: `Llegaste al límite de ${LIMITE_POR_INSTALACION} pedidos de hoy.`, usados: LIMITE_POR_INSTALACION, limite: LIMITE_POR_INSTALACION }, 429);
    }
    if ((await contar(env, claveGlobal)) >= LIMITE_GLOBAL) {
      return json({ error: "Se agotó el uso gratuito de hoy. Probá mañana." }, 429);
    }

    // Se cuenta antes de llamar: así un pedido que falla también consume cuota y no se puede reintentar sin límite.
    const dosDias = { expirationTtl: 172800 };
    const usados = await contar(env, claveInstalacion);
    await env.LIMITS.put(claveInstalacion, String(usados + 1), dosDias);
    await env.LIMITS.put(claveGlobal, String((await contar(env, claveGlobal)) + 1), dosDias);

    let ultimoEstado = 0;
    for (const modelo of MODELOS) {
      try {
        const respuesta = await llamarGemini(env, modelo, pedido.texto, pedido.instruccion);
        ultimoEstado = respuesta.status;
        // Cualquier fallo (modelo inexistente, saturación, timeout): se prueba el siguiente modelo.
        if (!respuesta.ok) continue;
        const datos = await respuesta.json();
        const texto = (datos?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
        if (texto) return json({ texto, modelo, usados: usados + 1, limite: LIMITE_POR_INSTALACION });
      } catch {
        continue;
      }
    }
    // Sin clave válida: no tiene sentido seguir, y el mensaje tiene que decirlo.
    if (ultimoEstado === 401 || ultimoEstado === 403) {
      return json({ error: "La clave de Gemini no es válida o no tiene permiso. Avisá al administrador de Edumi." }, 502);
    }
    return json({ error: `La IA está saturada o no está disponible (código de Gemini: ${ultimoEstado || "sin respuesta"}). Probá de nuevo en unos minutos.` }, 503);
  },
};
