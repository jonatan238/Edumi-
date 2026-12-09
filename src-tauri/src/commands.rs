//! Comandos de datos: CRUD genérico sobre la lista blanca de `schema.rs`,
//! papelera (borrado lógico), vínculos entre registros y preferencias.

use rusqlite::{params, params_from_iter, types::Value as SqlValue, types::ValueRef, Connection};
use serde_json::{Map, Value};
use tauri::State;
use uuid::Uuid;

use crate::db::{conn, err, Db};
use crate::schema::{self, TableSpec, ITEM_TYPES};

/// Marca de tiempo en formato ISO (UTC) generada por SQLite.
const NOW: &str = "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')";

fn to_sql(v: &Value) -> SqlValue {
    match v {
        Value::Null => SqlValue::Null,
        Value::Bool(b) => SqlValue::Integer(i64::from(*b)),
        Value::Number(n) => match n.as_i64() {
            Some(i) => SqlValue::Integer(i),
            None => SqlValue::Real(n.as_f64().unwrap_or(0.0)),
        },
        Value::String(s) => SqlValue::Text(s.clone()),
        other => SqlValue::Text(other.to_string()),
    }
}

fn is_blank(v: &Value) -> bool {
    match v {
        Value::Null => true,
        Value::String(s) => s.trim().is_empty(),
        _ => false,
    }
}

fn row_to_json(row: &rusqlite::Row, cols: &[String]) -> rusqlite::Result<Value> {
    let mut map = Map::new();
    for (i, name) in cols.iter().enumerate() {
        let value = match row.get_ref(i)? {
            ValueRef::Null => Value::Null,
            ValueRef::Integer(n) => Value::from(n),
            ValueRef::Real(f) => Value::from(f),
            ValueRef::Text(t) => Value::String(String::from_utf8_lossy(t).into_owned()),
            ValueRef::Blob(_) => Value::Null,
        };
        map.insert(name.clone(), value);
    }
    Ok(Value::Object(map))
}

fn query_rows(conn: &Connection, sql: &str, params: Vec<SqlValue>) -> Result<Vec<Value>, String> {
    let mut stmt = conn.prepare(sql).map_err(err)?;
    let cols: Vec<String> = stmt.column_names().into_iter().map(|c| c.to_string()).collect();
    let mut rows = stmt.query(params_from_iter(params.iter())).map_err(err)?;
    let mut out = Vec::new();
    while let Some(row) = rows.next().map_err(err)? {
        out.push(row_to_json(row, &cols).map_err(err)?);
    }
    Ok(out)
}

fn fetch_one(conn: &Connection, table: &str, id: &str) -> Result<Value, String> {
    let sql = format!("SELECT * FROM \"{table}\" WHERE id = ?1");
    query_rows(conn, &sql, vec![SqlValue::Text(id.to_string())])?
        .into_iter()
        .next()
        .ok_or_else(|| "No se encontró el registro".to_string())
}

/// Valida que las claves existan en la lista blanca y que los obligatorios estén completos.
fn build_fields(
    spec: &TableSpec,
    data: &Map<String, Value>,
    creating: bool,
) -> Result<Vec<(String, SqlValue)>, String> {
    for key in data.keys() {
        if !spec.columns.contains(&key.as_str()) {
            return Err(format!("El campo «{key}» no existe en {}", spec.name));
        }
    }
    for required in spec.required {
        match data.get(*required) {
            None if creating => return Err(format!("Falta completar «{required}».")),
            Some(v) if is_blank(v) => return Err(format!("Falta completar «{required}».")),
            _ => {}
        }
    }
    Ok(data.iter().map(|(k, v)| (k.clone(), to_sql(v))).collect())
}

/// Revalida un ítem del contenido compartido (sección 9): tipo válido y campos mínimos de `data`.
fn validate_item(item_type: &str, data: &Value) -> Result<(), String> {
    let fields = ITEM_TYPES
        .iter()
        .find(|(t, _)| *t == item_type)
        .ok_or_else(|| "Tipo de ítem no válido".to_string())?
        .1;
    let parsed: Value = match data {
        Value::String(s) => serde_json::from_str(s)
            .map_err(|_| "Los datos del ítem no son válidos".to_string())?,
        other => other.clone(),
    };
    let object = parsed
        .as_object()
        .ok_or_else(|| "Los datos del ítem deben ser un objeto".to_string())?;
    for field in fields {
        match object.get(*field) {
            Some(v) if !is_blank(v) => {}
            _ => return Err(format!("Falta completar «{field}» en el ítem.")),
        }
    }
    Ok(())
}

/// Juegos que usan la colección de un ítem: un ítem en uso no se borra sin avisar (sección 9.4).
fn games_using_item(conn: &Connection, item_id: &str) -> Result<Vec<String>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT DISTINCT g.name FROM games g
             JOIN item_collections ic ON ic.collection_id = g.collection_id
             WHERE ic.item_id = ?1 AND g.deleted_at IS NULL",
        )
        .map_err(err)?;
    let names = stmt
        .query_map(params![item_id], |row| row.get::<_, String>(0))
        .map_err(err)?
        .collect::<rusqlite::Result<Vec<String>>>()
        .map_err(err)?;
    Ok(names)
}

#[tauri::command]
pub fn db_list(db: State<'_, Db>, table: String, trashed: bool) -> Result<Vec<Value>, String> {
    let spec = schema::table(&table)?;
    let conn = conn(&db)?;
    let filter = if trashed { "deleted_at IS NOT NULL" } else { "deleted_at IS NULL" };
    let sql = format!("SELECT * FROM \"{}\" WHERE {filter} ORDER BY updated_at DESC", spec.name);
    query_rows(&conn, &sql, Vec::new())
}

#[tauri::command]
pub fn db_create(db: State<'_, Db>, table: String, data: Map<String, Value>) -> Result<Value, String> {
    let spec = schema::table(&table)?;
    if spec.name == "items" {
        let item_type = data.get("item_type").and_then(Value::as_str).unwrap_or_default();
        let payload = data.get("data").cloned().unwrap_or(Value::Null);
        validate_item(item_type, &payload)?;
    }
    let fields = build_fields(spec, &data, true)?;
    let conn = conn(&db)?;

    let id = Uuid::new_v4().to_string();
    let mut columns = vec!["\"id\"".to_string()];
    let mut values = vec![SqlValue::Text(id.clone())];
    for (key, value) in fields {
        columns.push(format!("\"{key}\""));
        values.push(value);
    }
    let placeholders = (1..=values.len())
        .map(|i| format!("?{i}"))
        .collect::<Vec<_>>()
        .join(", ");
    let sql = format!(
        "INSERT INTO \"{}\" ({}) VALUES ({})",
        spec.name,
        columns.join(", "),
        placeholders
    );
    conn.execute(&sql, params_from_iter(values.iter())).map_err(err)?;
    fetch_one(&conn, spec.name, &id)
}

#[tauri::command]
pub fn db_update(
    db: State<'_, Db>,
    table: String,
    id: String,
    data: Map<String, Value>,
) -> Result<Value, String> {
    let spec = schema::table(&table)?;
    let conn = conn(&db)?;

    if spec.name == "items" {
        if let Some(payload) = data.get("data") {
            let item_type = match data.get("item_type").and_then(Value::as_str) {
                Some(t) => t.to_string(),
                None => conn
                    .query_row("SELECT item_type FROM items WHERE id = ?1", params![id], |row| {
                        row.get::<_, String>(0)
                    })
                    .map_err(err)?,
            };
            validate_item(&item_type, payload)?;
        }
    }

    let fields = build_fields(spec, &data, false)?;
    let mut sets: Vec<String> = fields
        .iter()
        .enumerate()
        .map(|(i, (key, _))| format!("\"{key}\" = ?{}", i + 1))
        .collect();
    sets.push(format!("\"updated_at\" = {NOW}"));
    let mut values: Vec<SqlValue> = fields.into_iter().map(|(_, v)| v).collect();
    values.push(SqlValue::Text(id.clone()));

    let sql = format!(
        "UPDATE \"{}\" SET {} WHERE id = ?{}",
        spec.name,
        sets.join(", "),
        values.len()
    );
    let changed = conn.execute(&sql, params_from_iter(values.iter())).map_err(err)?;
    if changed == 0 {
        return Err("No se encontró el registro".to_string());
    }
    fetch_one(&conn, spec.name, &id)
}

#[tauri::command]
pub fn db_trash(db: State<'_, Db>, table: String, id: String) -> Result<(), String> {
    let spec = schema::table(&table)?;
    let conn = conn(&db)?;
    let sql = format!(
        "UPDATE \"{}\" SET deleted_at = {NOW}, updated_at = {NOW} WHERE id = ?1 AND deleted_at IS NULL",
        spec.name
    );
    let changed = conn.execute(&sql, params![id]).map_err(err)?;
    if changed == 0 {
        return Err("El registro ya no está activo".to_string());
    }
    Ok(())
}

#[tauri::command]
pub fn db_restore(db: State<'_, Db>, table: String, id: String) -> Result<Value, String> {
    let spec = schema::table(&table)?;
    let conn = conn(&db)?;
    let sql = format!(
        "UPDATE \"{}\" SET deleted_at = NULL, updated_at = {NOW} WHERE id = ?1",
        spec.name
    );
    let changed = conn.execute(&sql, params![id]).map_err(err)?;
    if changed == 0 {
        return Err("No se encontró el registro".to_string());
    }
    fetch_one(&conn, spec.name, &id)
}

#[tauri::command]
pub fn db_purge(db: State<'_, Db>, table: String, id: String) -> Result<(), String> {
    let spec = schema::table(&table)?;
    let conn = conn(&db)?;
    if spec.name == "items" {
        let games = games_using_item(&conn, &id)?;
        if !games.is_empty() {
            return Err(format!(
                "Este ítem aparece en: {}. Quitalo de esas colecciones antes de eliminarlo definitivamente.",
                games.join(", ")
            ));
        }
    }
    let sql = format!("DELETE FROM \"{}\" WHERE id = ?1", spec.name);
    conn.execute(&sql, params![id]).map_err(err)?;
    Ok(())
}

#[tauri::command]
pub fn db_links_list(db: State<'_, Db>, link_table: String) -> Result<Vec<Value>, String> {
    let link = schema::link(&link_table)?;
    let conn = conn(&db)?;
    let sql = format!("SELECT \"{}\", \"{}\" FROM \"{}\"", link.a, link.b, link.name);
    query_rows(&conn, &sql, Vec::new())
}

/// Reemplaza todos los vínculos de un registro dueño (transacción).
#[tauri::command]
pub fn db_set_links(
    db: State<'_, Db>,
    link_table: String,
    owner_id: String,
    target_ids: Vec<String>,
) -> Result<(), String> {
    let link = schema::link(&link_table)?;
    let mut conn = conn(&db)?;
    let tx = conn.transaction().map_err(err)?;
    tx.execute(
        &format!("DELETE FROM \"{}\" WHERE \"{}\" = ?1", link.name, link.a),
        params![owner_id],
    )
    .map_err(err)?;
    for target in target_ids {
        tx.execute(
            &format!(
                "INSERT OR IGNORE INTO \"{}\" (\"{}\", \"{}\") VALUES (?1, ?2)",
                link.name, link.a, link.b
            ),
            params![owner_id, target],
        )
        .map_err(err)?;
    }
    tx.commit().map_err(err)
}

#[tauri::command]
pub fn settings_all(db: State<'_, Db>) -> Result<Map<String, Value>, String> {
    let conn = conn(&db)?;
    let rows = query_rows(&conn, "SELECT key, value FROM settings", Vec::new())?;
    let mut map = Map::new();
    for row in rows {
        if let (Some(k), Some(v)) = (row.get("key").and_then(Value::as_str), row.get("value")) {
            map.insert(k.to_string(), v.clone());
        }
    }
    Ok(map)
}

#[tauri::command]
pub fn settings_set(db: State<'_, Db>, key: String, value: String) -> Result<(), String> {
    if key.is_empty() || key.len() > 64 {
        return Err("Clave de preferencia no válida".to_string());
    }
    let conn = conn(&db)?;
    let sql = format!(
        "INSERT INTO settings (key, value, updated_at) VALUES (?1, ?2, {NOW})
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = {NOW}"
    );
    conn.execute(&sql, params![key, value]).map_err(err)?;
    Ok(())
}

/// Comprueba si un archivo vinculado sigue en su ruta (Biblioteca, sección 7.1).
#[tauri::command]
pub fn path_exists(path: String) -> bool {
    std::path::Path::new(&path).exists()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn obj(v: Value) -> Map<String, Value> {
        v.as_object().cloned().unwrap_or_default()
    }

    #[test]
    fn rejects_unknown_columns() {
        let spec = schema::table("courses").unwrap();
        let data = obj(serde_json::json!({ "name": "3° B", "hack": 1 }));
        assert!(build_fields(spec, &data, true).is_err());
    }

    #[test]
    fn requires_name_on_create() {
        let spec = schema::table("courses").unwrap();
        assert!(build_fields(spec, &obj(serde_json::json!({ "notes": "x" })), true).is_err());
        assert!(build_fields(spec, &obj(serde_json::json!({ "name": "  " })), false).is_err());
    }

    #[test]
    fn item_needs_fields_of_its_type() {
        let ok = serde_json::json!({ "enunciado": "Q", "respuesta_correcta": "A" });
        assert!(validate_item("pregunta", &ok).is_ok());
        let missing = serde_json::json!({ "enunciado": "Q" });
        assert!(validate_item("pregunta", &missing).is_err());
        assert!(validate_item("inventado", &ok).is_err());
    }

    #[test]
    fn crud_round_trip_and_trash() {
        let mut raw = crate::db::open_memory().unwrap();
        let tx = raw.transaction().unwrap();
        let spec = schema::table("courses").unwrap();
        let fields = build_fields(spec, &obj(serde_json::json!({ "name": "Inglés · 3° B", "archived": true })), true).unwrap();
        let id = Uuid::new_v4().to_string();
        let mut cols = vec!["\"id\"".to_string()];
        let mut vals = vec![SqlValue::Text(id.clone())];
        for (k, v) in fields {
            cols.push(format!("\"{k}\""));
            vals.push(v);
        }
        let placeholders = (1..=vals.len()).map(|i| format!("?{i}")).collect::<Vec<_>>().join(", ");
        tx.execute(&format!("INSERT INTO courses ({}) VALUES ({})", cols.join(", "), placeholders), params_from_iter(vals.iter())).unwrap();
        let row = fetch_one(&tx, "courses", &id).unwrap();
        assert_eq!(row["archived"], Value::from(1));
        assert_eq!(query_rows(&tx, "SELECT * FROM courses WHERE deleted_at IS NULL", vec![]).unwrap().len(), 1);
        tx.execute(&format!("UPDATE courses SET deleted_at = {NOW} WHERE id = ?1"), params![id]).unwrap();
        assert_eq!(query_rows(&tx, "SELECT * FROM courses WHERE deleted_at IS NULL", vec![]).unwrap().len(), 0);
    }
}
