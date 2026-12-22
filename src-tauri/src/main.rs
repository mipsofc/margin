#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use rusqlite::Connection;
use std::sync::Mutex;
use tauri::{Manager, State};
type Db = Mutex<Connection>;

#[tauri::command]
fn notes(db: State<Db>) -> Result<Vec<String>, String> {
    let conn = db.lock().unwrap();
    let query = || -> rusqlite::Result<Vec<String>> {
        let mut stmt = conn.prepare("SELECT data FROM notes ORDER BY rowid DESC")?;
        let result = stmt.query_map([], |row| row.get(0))?.collect();
        result
    };
    query().map_err(|e| e.to_string())
}
#[tauri::command]
fn write_note(db: State<Db>, id: String, data: Option<String>) -> Result<(), String> {
    let conn = db.lock().unwrap();
    match data {
        Some(value) => conn.execute(
            "INSERT INTO notes VALUES (?1,?2) ON CONFLICT(id) DO UPDATE SET data=excluded.data",
            [id, value],
        ),
        None => conn.execute("DELETE FROM notes WHERE id=?1", [id]),
    }
    .map(|_| ())
    .map_err(|e| e.to_string())
}
fn main() {
    tauri::Builder::default()
    .plugin(tauri_plugin_updater::Builder::new().build())
    .setup(|app|{
 let dir=app.path().app_data_dir()?;
 std::fs::create_dir_all(&dir)?;
 let db=Connection::open(dir.join("margin.sqlite3"))?;
 db.execute_batch("PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY,data TEXT NOT NULL);")?;
 app.manage(Mutex::new(db));
 Ok(())
 }).invoke_handler(tauri::generate_handler![notes,write_note]).run(tauri::generate_context!()).expect("Could not open Margin");
}
