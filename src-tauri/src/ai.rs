//! Asistente IA: proveedores con cuota gratuita, usados en orden con respaldo.
//! - Las claves viven en el Administrador de credenciales de Windows y nunca vuelven al frontend.
//! - Cada proveedor necesita autorización explícita de la docente (consentimiento) antes del primer uso.
//! - Si un proveedor responde con cuota agotada (429), queda en pausa un minuto y se prueba el siguiente.
//! - Solo se envía el texto que la docente seleccionó y la instrucción; nunca datos de alumnos.

use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::{json, Value};
use tauri::Manager;

use crate::db::{conn, Db};

const PAUSA_POR_CUOTA: Duration = Duration::from_secs(60);
const MAX_TEXTO: usize = 6000;
const MAX_INSTRUCCION: usize = 500;
const SERVICIO_CLAVES: &str = "Edumi-IA";

pub struct Proveedor {
    pub id: &'static str,
    pub nombre: &'static str,
    pub url: &'static str,
    pub modelo: &'static str,
}

/// Orden por defecto. Gemini y Mistral quedan fuera hasta que la docente los active a mano.
pub const PROVEEDORES: &[Proveedor] = &[
    Proveedor {
        id: "groq",
        nombre: "Groq",
        url: "https://api.groq.com/openai/v1/chat/completions",
        modelo: "openai/gpt-oss-120b",
    },
    Proveedor {
        id: "openrouter",
        nombre: "OpenRouter",
        url: "https://openrouter.ai/api/v1/chat/completions",
        modelo: "openrouter/free",
    },
];

/// Transporte HTTP: se reemplaza por una versión falsa en las pruebas.
pub trait Transporte {
    fn post(&self, url: &str, clave: &str, cuerpo: &Value) -> Result<(u16, String), String>;
}

/// Almacén de claves: Administrador de credenciales en la app, mapa en las pruebas.
pub trait Claves {
    fn leer(&self, id: &str) -> Option<String>;
    fn guardar(&self, id: &str, clave: &str) -> Result<(), String>;
    fn borrar(&self, id: &str) -> Result<(), String>;
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Respuesta {
    pub texto: String,
    pub proveedor: String,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct EstadoProveedor {
    pub id: String,
    pub nombre: String,
    pub tiene_clave: bool,
    pub autorizado: bool,
}

/// Pausas por cuota, en memoria: se reinician al cerrar la app.
#[derive(Default)]
pub struct EstadoIA {
    pausas: Mutex<HashMap<String, Instant>>,
}

/// Núcleo del respaldo: prueba los proveedores autorizados en orden y devuelve la primera respuesta válida.
/// No registra el texto ni las claves en ningún mensaje de error.
pub fn generar(
    candidatos: &[&Proveedor],
    claves: &dyn Claves,
    transporte: &dyn Transporte,
    pausas: &mut HashMap<String, Instant>,
    ahora: Instant,
    sistema: &str,
    usuario: &str,
) -> Result<Respuesta, String> {
    let mut motivos: Vec<String> = Vec::new();
    for p in candidatos {
        if let Some(hasta) = pausas.get(p.id) {
            if ahora < *hasta {
                motivos.push(format!("{}: en pausa por cuota", p.nombre));
                continue;
            }
        }
        let Some(clave) = claves.leer(p.id) else {
            motivos.push(format!("{}: falta la clave", p.nombre));
            continue;
        };
        let cuerpo = json!({
            "model": p.modelo,
            "temperature": 0.4,
            "messages": [
                { "role": "system", "content": sistema },
                { "role": "user", "content": usuario }
            ]
        });
        match transporte.post(p.url, &clave, &cuerpo) {
            Err(_) => motivos.push(format!("{}: sin conexión", p.nombre)),
            Ok((200, cuerpo_respuesta)) => {
                let texto = serde_json::from_str::<Value>(&cuerpo_respuesta)
                    .ok()
                    .and_then(|v| v["choices"][0]["message"]["content"].as_str().map(str::to_string))
                    .unwrap_or_default();
                if texto.trim().is_empty() {
                    motivos.push(format!("{}: respuesta vacía", p.nombre));
                    continue;
                }
                return Ok(Respuesta { texto, proveedor: p.nombre.to_string() });
            }
            Ok((429, _)) => {
                pausas.insert(p.id.to_string(), ahora + PAUSA_POR_CUOTA);
                motivos.push(format!("{}: cuota agotada", p.nombre));
            }
            Ok((401 | 403, _)) => motivos.push(format!("{}: la clave no es válida", p.nombre)),
            Ok((codigo, _)) => motivos.push(format!("{}: error {codigo}", p.nombre)),
        }
    }
    if motivos.is_empty() {
        return Err("Ningún proveedor está autorizado. Autorizá al menos uno en el Asistente.".into());
    }
    Err(format!("No se pudo generar con ningún proveedor ({}).", motivos.join("; ")))
}

fn validar(texto: &str, instruccion: &str) -> Result<(), String> {
    if texto.trim().is_empty() {
        return Err("Seleccioná un texto para trabajar.".into());
    }
    if texto.chars().count() > MAX_TEXTO {
        return Err("El texto es demasiado largo para el asistente. Seleccioná una parte más chica.".into());
    }
    if instruccion.trim().is_empty() || instruccion.chars().count() > MAX_INSTRUCCION {
        return Err("Escribí una instrucción de hasta 500 caracteres.".into());
    }
    Ok(())
}

const SISTEMA: &str = "Sos un asistente para docentes de inglés. Devolvé solo el contenido pedido, \
sin explicaciones extra. No incluyas nombres de alumnos.";

fn consentimiento(db: &Db, id: &str) -> Result<bool, String> {
    let c = conn(db)?;
    let valor: Option<String> = c
        .query_row("SELECT value FROM settings WHERE key = ?1", [format!("ia_consent_{id}")], |r| r.get(0))
        .ok();
    Ok(valor.as_deref() == Some("1"))
}

#[tauri::command]
pub fn ai_status(db: tauri::State<'_, Db>) -> Result<Vec<EstadoProveedor>, String> {
    let claves = KeyringClaves;
    PROVEEDORES
        .iter()
        .map(|p| {
            Ok(EstadoProveedor {
                id: p.id.to_string(),
                nombre: p.nombre.to_string(),
                tiene_clave: claves.leer(p.id).is_some(),
                autorizado: consentimiento(&db, p.id)?,
            })
        })
        .collect()
}

#[tauri::command]
pub fn ai_set_key(id: String, clave: String) -> Result<(), String> {
    let p = buscar(&id)?;
    let clave = clave.trim();
    if clave.is_empty() {
        return Err("La clave está vacía.".into());
    }
    KeyringClaves.guardar(p.id, clave)
}

#[tauri::command]
pub fn ai_clear_key(id: String) -> Result<(), String> {
    let p = buscar(&id)?;
    KeyringClaves.borrar(p.id)
}

#[tauri::command]
pub fn ai_set_consent(db: tauri::State<'_, Db>, id: String, autorizado: bool) -> Result<(), String> {
    let p = buscar(&id)?;
    let c = conn(&db)?;
    c.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2) \
         ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rusqlite::params![format!("ia_consent_{}", p.id), if autorizado { "1" } else { "0" }],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Genera contenido con el primer proveedor autorizado y disponible. Corre fuera del hilo de la ventana.
#[tauri::command]
pub async fn ai_generate(app: tauri::AppHandle, texto: String, instruccion: String) -> Result<Respuesta, String> {
    validar(&texto, &instruccion)?;
    tauri::async_runtime::spawn_blocking(move || {
        let db = app.state::<Db>();
        let estado = app.state::<EstadoIA>();
        let mut autorizados = Vec::new();
        for p in PROVEEDORES {
            if consentimiento(&db, p.id)? {
                autorizados.push(p);
            }
        }
        let mut pausas = estado.pausas.lock().map_err(|_| "El asistente no está disponible".to_string())?;
        generar(
            &autorizados,
            &KeyringClaves,
            &UreqTransporte,
            &mut pausas,
            Instant::now(),
            SISTEMA,
            &format!("{instruccion}\n\n---\n{texto}"),
        )
    })
    .await
    .map_err(|e| e.to_string())?
}

fn buscar(id: &str) -> Result<&'static Proveedor, String> {
    PROVEEDORES.iter().find(|p| p.id == id).ok_or_else(|| "Proveedor no conocido".to_string())
}

struct KeyringClaves;

impl Claves for KeyringClaves {
    fn leer(&self, id: &str) -> Option<String> {
        keyring::Entry::new(SERVICIO_CLAVES, id).ok()?.get_password().ok()
    }
    fn guardar(&self, id: &str, clave: &str) -> Result<(), String> {
        keyring::Entry::new(SERVICIO_CLAVES, id)
            .and_then(|e| e.set_password(clave))
            .map_err(|_| "No se pudo guardar la clave en el Administrador de credenciales.".to_string())
    }
    fn borrar(&self, id: &str) -> Result<(), String> {
        match keyring::Entry::new(SERVICIO_CLAVES, id).and_then(|e| e.delete_credential()) {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(_) => Err("No se pudo borrar la clave.".to_string()),
        }
    }
}

struct UreqTransporte;

impl Transporte for UreqTransporte {
    fn post(&self, url: &str, clave: &str, cuerpo: &Value) -> Result<(u16, String), String> {
        let resultado = ureq::post(url)
            .timeout(Duration::from_secs(30))
            .set("Authorization", &format!("Bearer {clave}"))
            .send_json(cuerpo.clone());
        match resultado {
            Ok(r) => Ok((r.status(), r.into_string().unwrap_or_default())),
            Err(ureq::Error::Status(codigo, r)) => Ok((codigo, r.into_string().unwrap_or_default())),
            Err(ureq::Error::Transport(_)) => Err("sin conexión".to_string()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    struct ClavesFalsas(HashMap<String, String>);
    impl Claves for ClavesFalsas {
        fn leer(&self, id: &str) -> Option<String> {
            self.0.get(id).cloned()
        }
        fn guardar(&self, _: &str, _: &str) -> Result<(), String> {
            Ok(())
        }
        fn borrar(&self, _: &str) -> Result<(), String> {
            Ok(())
        }
    }

    /// Respuestas por URL, en orden. Registra a qué URL se llamó.
    struct TransporteFalso {
        respuestas: HashMap<&'static str, (u16, String)>,
        llamadas: RefCell<Vec<String>>,
    }
    impl Transporte for TransporteFalso {
        fn post(&self, url: &str, _: &str, _: &Value) -> Result<(u16, String), String> {
            self.llamadas.borrow_mut().push(url.to_string());
            self.respuestas.get(url).cloned().ok_or_else(|| "sin conexión".to_string())
        }
    }

    fn ok(texto: &str) -> (u16, String) {
        (200, json!({ "choices": [{ "message": { "content": texto } }] }).to_string())
    }

    fn claves(ids: &[&str]) -> ClavesFalsas {
        ClavesFalsas(ids.iter().map(|id| (id.to_string(), "clave-de-prueba".to_string())).collect())
    }

    const GROQ: &str = "https://api.groq.com/openai/v1/chat/completions";
    const OR: &str = "https://openrouter.ai/api/v1/chat/completions";

    fn todos() -> Vec<&'static Proveedor> {
        PROVEEDORES.iter().collect()
    }

    #[test]
    fn usa_el_primero_si_responde_bien() {
        let t = TransporteFalso { respuestas: HashMap::from([(GROQ, ok("Hola")), (OR, ok("otra"))]), llamadas: RefCell::new(vec![]) };
        let r = generar(&todos(), &claves(&["groq", "openrouter"]), &t, &mut HashMap::new(), Instant::now(), "s", "u").unwrap();
        assert_eq!(r, Respuesta { texto: "Hola".into(), proveedor: "Groq".into() });
        assert_eq!(t.llamadas.borrow().len(), 1, "no gasta el segundo proveedor si el primero alcanza");
    }

    #[test]
    fn cuota_agotada_pasa_al_siguiente_y_pausa_al_primero() {
        let t = TransporteFalso {
            respuestas: HashMap::from([(GROQ, (429, String::new())), (OR, ok("desde OpenRouter"))]),
            llamadas: RefCell::new(vec![]),
        };
        let mut pausas = HashMap::new();
        let ahora = Instant::now();
        let r = generar(&todos(), &claves(&["groq", "openrouter"]), &t, &mut pausas, ahora, "s", "u").unwrap();
        assert_eq!(r.proveedor, "OpenRouter");
        assert!(pausas.contains_key("groq"), "Groq queda en pausa tras un 429");

        // Dentro de la pausa, Groq no se vuelve a llamar.
        t.llamadas.borrow_mut().clear();
        generar(&todos(), &claves(&["groq", "openrouter"]), &t, &mut pausas, ahora, "s", "u").unwrap();
        assert_eq!(t.llamadas.borrow().as_slice(), &[OR.to_string()]);

        // Pasado el minuto, Groq vuelve a probarse.
        t.llamadas.borrow_mut().clear();
        let despues = ahora + PAUSA_POR_CUOTA + Duration::from_secs(1);
        generar(&todos(), &claves(&["groq", "openrouter"]), &t, &mut pausas, despues, "s", "u").unwrap();
        assert_eq!(t.llamadas.borrow().first().map(String::as_str), Some(GROQ));
    }

    #[test]
    fn sin_autorizacion_no_se_llama_a_ningun_proveedor() {
        let t = TransporteFalso { respuestas: HashMap::new(), llamadas: RefCell::new(vec![]) };
        let err = generar(&[], &claves(&["groq"]), &t, &mut HashMap::new(), Instant::now(), "s", "u").unwrap_err();
        assert!(err.contains("Autorizá"), "{err}");
        assert!(t.llamadas.borrow().is_empty());
    }

    #[test]
    fn sin_clave_se_salta_el_proveedor() {
        let t = TransporteFalso { respuestas: HashMap::from([(OR, ok("ok"))]), llamadas: RefCell::new(vec![]) };
        let r = generar(&todos(), &claves(&["openrouter"]), &t, &mut HashMap::new(), Instant::now(), "s", "u").unwrap();
        assert_eq!(r.proveedor, "OpenRouter");
        assert_eq!(t.llamadas.borrow().as_slice(), &[OR.to_string()]);
    }

    #[test]
    fn clave_invalida_y_error_de_servidor_no_cortan_la_cadena() {
        let t = TransporteFalso {
            respuestas: HashMap::from([(GROQ, (401, String::new())), (OR, (500, String::new()))]),
            llamadas: RefCell::new(vec![]),
        };
        let err = generar(&todos(), &claves(&["groq", "openrouter"]), &t, &mut HashMap::new(), Instant::now(), "s", "u").unwrap_err();
        assert!(err.contains("la clave no es válida") && err.contains("error 500"), "{err}");
        assert_eq!(t.llamadas.borrow().len(), 2, "prueba todos antes de rendirse");
    }

    #[test]
    fn respuesta_vacia_se_trata_como_fallo() {
        let t = TransporteFalso {
            respuestas: HashMap::from([(GROQ, ok("   ")), (OR, ok("final"))]),
            llamadas: RefCell::new(vec![]),
        };
        let r = generar(&todos(), &claves(&["groq", "openrouter"]), &t, &mut HashMap::new(), Instant::now(), "s", "u").unwrap();
        assert_eq!(r.texto, "final");
    }

    #[test]
    fn valida_texto_vacio_largo_e_instruccion() {
        assert!(validar("   ", "hacé preguntas").is_err());
        assert!(validar(&"a".repeat(MAX_TEXTO + 1), "x").is_err());
        assert!(validar("texto", "").is_err());
        assert!(validar("texto", &"b".repeat(MAX_INSTRUCCION + 1)).is_err());
        assert!(validar("texto", "hacé preguntas").is_ok());
    }

    #[test]
    fn el_mensaje_de_error_no_incluye_el_texto_ni_la_clave() {
        let t = TransporteFalso { respuestas: HashMap::from([(GROQ, (401, "secreto-del-proveedor".into()))]), llamadas: RefCell::new(vec![]) };
        let err = generar(&todos(), &claves(&["groq"]), &t, &mut HashMap::new(), Instant::now(), "s", "contenido-privado").unwrap_err();
        assert!(!err.contains("contenido-privado") && !err.contains("clave-de-prueba") && !err.contains("secreto-del-proveedor"), "{err}");
    }
}
