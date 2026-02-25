use tauri::Manager;
use rusqlite::Connection;
use std::fs;

/// Inicializa e configura a nossa base de dados local.
pub fn initialize_database(app_handle: &tauri::AppHandle) -> Result<Connection, rusqlite::Error> {
    let app_data_dir = app_handle.path().app_data_dir()
        .expect("Falha crítica: Não foi possível determinar a pasta de dados do projeto.");

    fs::create_dir_all(&app_data_dir)
        .expect("Falha crítica: O sistema impediu a criação da pasta na AppData.");

    let db_path = app_data_dir.join("lumina.db");
    let conn = Connection::open(db_path)?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            weight INTEGER NOT NULL,
            weight_label TEXT NOT NULL,
            done BOOLEAN DEFAULT 0,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            due_date TEXT DEFAULT '',
            scheduled_time TEXT DEFAULT '',
            duration_minutes INTEGER DEFAULT 0
        )",
        (),
    )?;

    // Tenta adicionar a coluna due_date e tempo caso a tabela já exista do projeto original
    // Erros (como 'duplicate column') serão ignorados silenciosamente para não quebrar o app
    let _ = conn.execute("ALTER TABLE tasks ADD COLUMN due_date TEXT DEFAULT ''", ());
    let _ = conn.execute("ALTER TABLE tasks ADD COLUMN scheduled_time TEXT DEFAULT ''", ());
    let _ = conn.execute("ALTER TABLE tasks ADD COLUMN duration_minutes INTEGER DEFAULT 0", ());

    conn.execute(
        "CREATE TABLE IF NOT EXISTS blueprints (
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            icon TEXT NOT NULL,
            done BOOLEAN DEFAULT 0
        )",
        (),
    )?;

    // Fallback safe para atualizar bases antigas
    let _ = conn.execute("ALTER TABLE blueprints ADD COLUMN done BOOLEAN DEFAULT 0", ());

    conn.execute(
        "CREATE TABLE IF NOT EXISTS blueprint_steps (
            id INTEGER PRIMARY KEY,
            blueprint_id INTEGER NOT NULL,
            title TEXT NOT NULL,
            done BOOLEAN DEFAULT 0,
            FOREIGN KEY (blueprint_id) REFERENCES blueprints(id) ON DELETE CASCADE
        )",
        (),
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS notes (
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )",
        (),
    )?;

    conn.execute(
        "CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )",
        (),
    )?;

    Ok(conn)
}
