//! Asistente IA de Edumi: habla solo con el intermediario (Cloudflare Worker, carpeta `worker/`).
//! La clave de Gemini nunca está en la app. El intermediario aplica el límite diario y elige el modelo.
//! - Se envía solo el texto seleccionado y la instrucción, nunca datos de alumnos.
//! - Cada instalación tiene un identificador aleatorio (no sale de la PC salvo en cada pedido).
//! - La docente autoriza el envío antes del primer uso.

use std::time::Duration;

use serde::Serialize;
use serde_json::{json, Value};
use tauri::Manager;

use crate::db::{conn, Db};

/// Dirección del intermediario. Reemplazar por la URL real después de `wrangler deploy`.
const URL_IA: &str = "https://edumi-ia.pjonatan140.workers.dev";
const CABECERA_APP: (&str, &str) = ("X-Edumi-App", "edumi-1");
const MAX_TEXTO: usize = 6000;
const MAX_INSTRUCCION: usize = 500;
const CLAVE_CONSENTIMIENTO: &str = "ia_consent";
const CLAVE_INSTALACION: &str = "ia_install_id";

/// Transporte HTTP: se reemplaza por una versión falsa en las pruebas.
pub trait Transporte {
    fn post(&self, url: &str, cuerpo: &Value) -> Result<(u16, String), String>;
    fn get(&self, url: &str) -> Result<(u16, String), String>;
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Respuesta {
    pub texto: String,
    pub modelo: String,
    pub usados: Option<u64>,
    pub limite: Option<u64>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Uso {
    pub usados: u64,
    pub limite: u64,
}

#[derive(Serialize, Clone, Debug)]
#[serde(rename_all = "camelCase")]
pub struct EstadoIA {
    pub autorizado: bool,
}

pub fn validar(texto: &str, instruccion: &str) -> Result<(), String> {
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

pub fn construir_pedido(id_instalacion: &str, texto: &str, instruccion: &str, dia: &str) -> Value {
    json!({ "id": id_instalacion, "texto": texto, "instruccion": instruccion, "dia": dia })
}

/// El día local llega de la app como AAAA-MM-DD; cualquier otra cosa se rechaza.
pub fn validar_dia(dia: &str) -> Result<(), String> {
    let bytes = dia.as_bytes();
    let formato = bytes.len() == 10
        && bytes[4] == b'-'
        && bytes[7] == b'-'
        && bytes.iter().enumerate().all(|(i, b)| i == 4 || i == 7 || b.is_ascii_digit());
    if formato { Ok(()) } else { Err("Fecha no válida.".into()) }
}

/// Interpreta la respuesta del intermediario. El mensaje de error viene ya en español; nunca incluye el texto enviado.
pub fn interpretar(codigo: u16, cuerpo: &str) -> Result<Respuesta, String> {
    let datos: Value = serde_json::from_str(cuerpo).unwrap_or(Value::Null);
    if codigo == 200 {
        let texto = datos["texto"].as_str().unwrap_or_default().trim().to_string();
        if texto.is_empty() {
            return Err("La IA no devolvió texto. Probá de nuevo.".into());
        }
        let modelo = datos["modelo"].as_str().unwrap_or_default().to_string();
        return Ok(Respuesta {
            texto,
            modelo,
            usados: datos["usados"].as_u64(),
            limite: datos["limite"].as_u64(),
        });
    }
    match datos["error"].as_str() {
        Some(mensaje) if !mensaje.is_empty() => Err(mensaje.to_string()),
        _ => Err(format!("No se pudo generar el contenido (error {codigo}).")),
    }
}

fn autorizado(db: &Db) -> Result<bool, String> {
    Ok(leer_ajuste(db, CLAVE_CONSENTIMIENTO)?.as_deref() == Some("1"))
}

fn leer_ajuste(db: &Db, clave: &str) -> Result<Option<String>, String> {
    let c = conn(db)?;
    Ok(c.query_row("SELECT value FROM settings WHERE key = ?1", [clave], |r| r.get(0)).ok())
}

fn escribir_ajuste(db: &Db, clave: &str, valor: &str) -> Result<(), String> {
    let c = conn(db)?;
    c.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        rusqlite::params![clave, valor],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

/// Identificador aleatorio de esta instalación. Se crea una vez y se guarda en la base.
fn id_instalacion(db: &Db) -> Result<String, String> {
    if let Some(id) = leer_ajuste(db, CLAVE_INSTALACION)? {
        if !id.is_empty() {
            return Ok(id);
        }
    }
    let id = uuid::Uuid::new_v4().to_string();
    escribir_ajuste(db, CLAVE_INSTALACION, &id)?;
    Ok(id)
}

/// Cuántos pedidos lleva hoy esta instalación. No gasta cuota.
#[tauri::command]
pub async fn ai_usage(app: tauri::AppHandle, dia: String) -> Result<Uso, String> {
    validar_dia(&dia)?;
    tauri::async_runtime::spawn_blocking(move || {
        let db = app.state::<Db>();
        let id = id_instalacion(&db)?;
        let (codigo, cuerpo) = UreqTransporte.get(&format!("{URL_IA}?id={id}&dia={dia}"))?;
        let datos: Value = serde_json::from_str(&cuerpo).unwrap_or(Value::Null);
        match (codigo, datos["usados"].as_u64(), datos["limite"].as_u64()) {
            (200, Some(usados), Some(limite)) => Ok(Uso { usados, limite }),
            _ => Err("No se pudo leer el uso del asistente.".to_string()),
        }
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn ai_status(db: tauri::State<'_, Db>) -> Result<EstadoIA, String> {
    Ok(EstadoIA { autorizado: autorizado(&db)? })
}

#[tauri::command]
pub fn ai_set_consent(db: tauri::State<'_, Db>, autorizado: bool) -> Result<(), String> {
    escribir_ajuste(&db, CLAVE_CONSENTIMIENTO, if autorizado { "1" } else { "0" })
}

/// Genera contenido a partir del texto seleccionado. Corre fuera del hilo de la ventana.
#[tauri::command]
pub async fn ai_generate(app: tauri::AppHandle, texto: String, instruccion: String, dia: String) -> Result<Respuesta, String> {
    validar(&texto, &instruccion)?;
    validar_dia(&dia)?;
    tauri::async_runtime::spawn_blocking(move || {
        let db = app.state::<Db>();
        if !autorizado(&db)? {
            return Err("Autorizá el envío en el Asistente antes de usarlo.".to_string());
        }
        let id = id_instalacion(&db)?;
        let pedido = construir_pedido(&id, &texto, &instruccion, &dia);
        UreqTransporte.post(URL_IA, &pedido).and_then(|(codigo, cuerpo)| interpretar(codigo, &cuerpo))
    })
    .await
    .map_err(|e| e.to_string())?
}

struct UreqTransporte;

impl Transporte for UreqTransporte {
    fn post(&self, url: &str, cuerpo: &Value) -> Result<(u16, String), String> {
        let resultado = ureq::post(url)
            .timeout(Duration::from_secs(40))
            .set(CABECERA_APP.0, CABECERA_APP.1)
            .send_json(cuerpo.clone());
        respuesta_de(resultado)
    }

    fn get(&self, url: &str) -> Result<(u16, String), String> {
        let resultado = ureq::get(url)
            .timeout(Duration::from_secs(20))
            .set(CABECERA_APP.0, CABECERA_APP.1)
            .call();
        respuesta_de(resultado)
    }
}

fn respuesta_de(resultado: Result<ureq::Response, ureq::Error>) -> Result<(u16, String), String> {
    match resultado {
        Ok(r) => Ok((r.status(), r.into_string().unwrap_or_default())),
        Err(ureq::Error::Status(codigo, r)) => Ok((codigo, r.into_string().unwrap_or_default())),
        Err(ureq::Error::Transport(_)) => Err("Sin conexión con el asistente. Revisá internet.".to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::cell::RefCell;

    struct TransporteFalso {
        respuesta: Result<(u16, String), String>,
        urls: RefCell<Vec<String>>,
        cuerpos: RefCell<Vec<Value>>,
    }
    impl Transporte for TransporteFalso {
        fn post(&self, url: &str, cuerpo: &Value) -> Result<(u16, String), String> {
            self.urls.borrow_mut().push(url.to_string());
            self.cuerpos.borrow_mut().push(cuerpo.clone());
            self.respuesta.clone()
        }
        fn get(&self, _url: &str) -> Result<(u16, String), String> {
            self.respuesta.clone()
        }
    }

    #[test]
    fn el_pedido_lleva_solo_id_texto_e_instruccion() {
        let p = construir_pedido("0b6f1c2e-1111-4222-8333-444455556666", "Texto de clase", "hacé 3 preguntas", "2026-12-16");
        let mut claves: Vec<&str> = p.as_object().unwrap().keys().map(String::as_str).collect();
        claves.sort();
        assert_eq!(claves, vec!["dia", "id", "instruccion", "texto"]);
        assert_eq!(p["dia"], "2026-12-16");
    }

    #[test]
    fn respuesta_correcta_devuelve_texto_y_modelo() {
        let r = interpretar(200, r#"{"texto":"1. What is…?","modelo":"gemini-2.5-flash-lite","usados":3,"limite":30}"#).unwrap();
        assert_eq!(r.texto, "1. What is…?");
        assert_eq!(r.modelo, "gemini-2.5-flash-lite");
        assert_eq!((r.usados, r.limite), (Some(3), Some(30)));
    }

    #[test]
    fn errores_del_intermediario_llegan_en_espanol() {
        let e = interpretar(429, r#"{"error":"Llegaste al límite de 30 pedidos de hoy."}"#).unwrap_err();
        assert!(e.contains("límite"), "{e}");
    }

    #[test]
    fn error_sin_mensaje_del_intermediario_da_un_texto_generico() {
        let e = interpretar(502, "<html>bad gateway</html>").unwrap_err();
        assert_eq!(e, "No se pudo generar el contenido (error 502).");
    }

    #[test]
    fn respuesta_vacia_es_un_error() {
        assert!(interpretar(200, r#"{"texto":"  ","modelo":"x"}"#).is_err());
    }

    #[test]
    fn el_dia_debe_tener_formato_fecha() {
        assert!(validar_dia("2026-12-16").is_ok());
        assert!(validar_dia("16/12/2026").is_err());
        assert!(validar_dia("2026-12-1x").is_err());
        assert!(validar_dia("").is_err());
    }

    #[test]
    fn valida_texto_y_instruccion() {
        assert!(validar("   ", "hacé preguntas").is_err());
        assert!(validar(&"a".repeat(MAX_TEXTO + 1), "x").is_err());
        assert!(validar("texto", "").is_err());
        assert!(validar("texto", &"b".repeat(MAX_INSTRUCCION + 1)).is_err());
        assert!(validar("texto", "hacé preguntas").is_ok());
    }

    #[test]
    fn el_transporte_falso_recibe_la_url_del_intermediario() {
        let t = TransporteFalso {
            respuesta: Ok((200, r#"{"texto":"ok","modelo":"m"}"#.into())),
            urls: RefCell::new(vec![]),
            cuerpos: RefCell::new(vec![]),
        };
        let p = construir_pedido("id", "t", "i", "2026-12-16");
        let (codigo, cuerpo) = t.post(URL_IA, &p).unwrap();
        assert_eq!(interpretar(codigo, &cuerpo).unwrap().texto, "ok");
        assert_eq!(t.urls.borrow().as_slice(), &[URL_IA.to_string()]);
        assert_eq!(t.cuerpos.borrow()[0]["texto"], "t");
    }
}
