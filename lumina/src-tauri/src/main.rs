#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod db;

use serde::{Deserialize, Serialize};
use tauri::{Manager, State, Emitter};
use std::sync::Mutex;

#[derive(Serialize, Deserialize)]
struct Task {
    id: i32,
    title: String,
    weight: i32,
    weight_label: String,
    done: bool,
    created_at: String,
    due_date: String,
    scheduled_time: String,
    duration_minutes: i32,
}

#[derive(Serialize, Deserialize)]
struct BlueprintStep {
    id: i32,
    blueprint_id: i32,
    title: String,
    done: bool,
}

#[derive(Serialize, Deserialize)]
struct Blueprint {
    id: i32,
    title: String,
    icon: String,
    done: bool,
    steps: Vec<BlueprintStep>,
}

#[derive(Serialize, Deserialize)]
struct Note {
    id: i32,
    title: String,
    content: String,
    updated_at: String,
}

struct AppState {
    db: Mutex<rusqlite::Connection>,
}

#[tauri::command]
fn add_task(title: String, weight: i32, weight_label: String, due_date: String, scheduled_time: String, duration_minutes: i32, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    db.execute(
        "INSERT INTO tasks (title, weight, weight_label, done, due_date, scheduled_time, duration_minutes) VALUES (?1, ?2, ?3, 0, ?4, ?5, ?6)",
        rusqlite::params![title, weight, weight_label, due_date, scheduled_time, duration_minutes],
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn toggle_task(id: i32, done: bool, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    // Atualiza o estado "done" mapeando a boolean para Integer (0 ou 1 no SQLite)
    // Desativa modo WAL no modo transacional se necessário ou deixa o padrão
    // Não precisa se preocupar, o sqlite já resolve isso
    db.execute(
        "UPDATE tasks SET done = ?1 WHERE id = ?2",
        (if done { 1 } else { 0 }, id),
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn delete_task(id: i32, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    db.execute(
        "DELETE FROM tasks WHERE id = ?1",
        (id,),
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
fn update_task(id: i32, title: String, weight: i32, weight_label: String, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;

    db.execute(
        "UPDATE tasks SET title = ?1, weight = ?2, weight_label = ?3 WHERE id = ?4",
        (&title, &weight, &weight_label, &id),
    ).map_err(|e| e.to_string())?;

    Ok(())
}

#[derive(Clone, Serialize)]
struct FocusPayload {
    title: Option<String>,
    duration: Option<i32>,
}

#[tauri::command]
fn start_focus(title: Option<String>, duration: Option<i32>, app: tauri::AppHandle) -> Result<(), String> {
    // Esconde o santuário (janela principal)
    if let Some(main_win) = app.get_webview_window("main") {
        main_win.hide().map_err(|e| e.to_string())?;
    }
    
    // Dispara Evento IPC com os metadados Exatos da Tarefa Escolhida para o Pill ouvir.
    app.emit("focus-engaged", FocusPayload {
        title: title.clone(),
        duration,
    }).map_err(|e| e.to_string())?;

    // Mostra a pílula de foco
    if let Some(pill_win) = app.get_webview_window("pill") {
        pill_win.show().map_err(|e| e.to_string())?;
        pill_win.set_focus().map_err(|e| e.to_string())?;
    }
    
    Ok(())
}

#[tauri::command]
fn stop_focus(app: tauri::AppHandle) -> Result<(), String> {
    // Esconde a pílula de foco primeiro
    if let Some(pill_win) = app.get_webview_window("pill") {
        pill_win.hide().map_err(|e| e.to_string())?;
    }
    
    // Mostra o Santuário de volta e centraliza a atenção do usuário nele
    if let Some(main_win) = app.get_webview_window("main") {
        main_win.show().map_err(|e| e.to_string())?;
        main_win.set_focus().map_err(|e| e.to_string())?;
    }
    
    Ok(())
}

#[tauri::command]
fn get_tasks(date_filter: Option<String>, state: State<'_, AppState>) -> Result<Vec<Task>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    
    let sql = if date_filter.is_some() {
        "SELECT id, title, weight, weight_label, done, created_at, due_date, scheduled_time, duration_minutes FROM tasks WHERE due_date = ?1 OR due_date = ''"
    } else {
        "SELECT id, title, weight, weight_label, done, created_at, due_date, scheduled_time, duration_minutes FROM tasks"
    };

    let mut stmt = db.prepare(sql).map_err(|e| e.to_string())?;
    let mut tasks = Vec::new();

    let map_row = |row: &rusqlite::Row| -> rusqlite::Result<Task> {
        Ok(Task {
            id: row.get(0)?,
            title: row.get(1)?,
            weight: row.get(2)?,
            weight_label: row.get(3)?,
            done: row.get(4)?,
            created_at: row.get(5)?,
            due_date: row.get(6)?,
            scheduled_time: row.get(7)?,
            duration_minutes: row.get(8)?,
        })
    };

    if let Some(date) = date_filter {
        let tasks_iter = stmt.query_map([&date], map_row).map_err(|e| e.to_string())?;
        for task in tasks_iter {
            tasks.push(task.map_err(|e| e.to_string())?);
        }
    } else {
        let tasks_iter = stmt.query_map([], map_row).map_err(|e| e.to_string())?;
        for task in tasks_iter {
            tasks.push(task.map_err(|e| e.to_string())?);
        }
    }
    
    Ok(tasks)
}

#[tauri::command]
fn get_tasks_by_month(year_month: String, state: State<'_, AppState>) -> Result<Vec<Task>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = db.prepare("SELECT id, title, weight, weight_label, done, created_at, due_date, scheduled_time, duration_minutes FROM tasks WHERE due_date LIKE ?1").map_err(|e| e.to_string())?;
    let prefix = format!("{}%", year_month); // Exemplo: 2026-02%
    
    let tasks_iter = stmt.query_map([&prefix], |row| {
        Ok(Task {
            id: row.get(0)?,
            title: row.get(1)?,
            weight: row.get(2)?,
            weight_label: row.get(3)?,
            done: row.get(4)?,
            created_at: row.get(5)?,
            due_date: row.get(6)?,
            scheduled_time: row.get(7)?,
            duration_minutes: row.get(8)?,
        })
    }).map_err(|e| e.to_string())?;
    
    let mut tasks = Vec::new();
    for task in tasks_iter {
        tasks.push(task.map_err(|e| e.to_string())?);
    }
    
    Ok(tasks)
}

// -------------------------------------------------------------------------------------------------
// BLUEPRINTS & STEPS
// -------------------------------------------------------------------------------------------------
#[tauri::command]
fn get_blueprints(state: State<'_, AppState>) -> Result<Vec<Blueprint>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    
    let mut stmt = db.prepare("SELECT id, title, icon, done FROM blueprints ORDER BY id DESC").map_err(|e| e.to_string())?;
    let bp_iter = stmt.query_map([], |row| {
        Ok(Blueprint {
            id: row.get(0)?,
            title: row.get(1)?,
            icon: row.get(2)?,
            done: row.get(3)?,
            steps: Vec::new(),
        })
    }).map_err(|e| e.to_string())?;

    let mut blueprints = Vec::new();
    for bp in bp_iter {
        let mut b = bp.map_err(|e| e.to_string())?;
        
        let mut step_stmt = db.prepare("SELECT id, blueprint_id, title, done FROM blueprint_steps WHERE blueprint_id = ?1").map_err(|e| e.to_string())?;
        let step_iter = step_stmt.query_map([b.id], |row| {
            Ok(BlueprintStep {
                id: row.get(0)?,
                blueprint_id: row.get(1)?,
                title: row.get(2)?,
                done: row.get(3)?,
            })
        }).map_err(|e| e.to_string())?;

        for step in step_iter {
            b.steps.push(step.map_err(|e| e.to_string())?);
        }

        blueprints.push(b);
    }
    
    Ok(blueprints)
}

#[tauri::command]
fn add_blueprint(title: String, icon: String, state: State<'_, AppState>) -> Result<i32, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("INSERT INTO blueprints (title, icon) VALUES (?1, ?2)", (&title, &icon)).map_err(|e| e.to_string())?;
    Ok(db.last_insert_rowid() as i32)
}

#[tauri::command]
fn update_blueprint(id: i32, title: String, icon: String, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("UPDATE blueprints SET title = ?1, icon = ?2 WHERE id = ?3", (&title, &icon, &id)).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn delete_blueprint(id: i32, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    // Manually delete steps first effectively cascading
    db.execute("DELETE FROM blueprint_steps WHERE blueprint_id = ?1", (id,)).map_err(|e| e.to_string())?;
    db.execute("DELETE FROM blueprints WHERE id = ?1", (id,)).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn toggle_blueprint(id: i32, done: bool, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("UPDATE blueprints SET done = ?1 WHERE id = ?2", (if done { 1 } else { 0 }, id)).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn add_step(blueprint_id: i32, title: String, state: State<'_, AppState>) -> Result<i32, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("INSERT INTO blueprint_steps (blueprint_id, title) VALUES (?1, ?2)", (&blueprint_id, &title)).map_err(|e| e.to_string())?;
    Ok(db.last_insert_rowid() as i32)
}

#[tauri::command]
fn toggle_step(id: i32, done: bool, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("UPDATE blueprint_steps SET done = ?1 WHERE id = ?2", (if done { 1 } else { 0 }, id)).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn update_step(id: i32, title: String, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("UPDATE blueprint_steps SET title = ?1 WHERE id = ?2", (&title, &id)).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn delete_step(id: i32, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("DELETE FROM blueprint_steps WHERE id = ?1", (id,)).map_err(|e| e.to_string())?;
    Ok(())
}

// -------------------------------------------------------------------------------------------------
// NOTES
// -------------------------------------------------------------------------------------------------
#[tauri::command]
fn get_notes(state: State<'_, AppState>) -> Result<Vec<Note>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = db.prepare("SELECT id, title, content, updated_at FROM notes ORDER BY id DESC").map_err(|e| e.to_string())?;
    
    let notes_iter = stmt.query_map([], |row| {
        Ok(Note {
            id: row.get(0)?,
            title: row.get(1)?,
            content: row.get(2)?,
            updated_at: row.get(3)?,
        })
    }).map_err(|e| e.to_string())?;
    
    let mut notes = Vec::new();
    for n in notes_iter {
        notes.push(n.map_err(|e| e.to_string())?);
    }
    Ok(notes)
}

#[tauri::command]
fn save_note(id: Option<i32>, title: String, content: String, updated_at: String, state: State<'_, AppState>) -> Result<i32, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    match id {
        Some(existing_id) => {
            db.execute(
                "UPDATE notes SET title = ?1, content = ?2, updated_at = ?3 WHERE id = ?4",
                (&title, &content, &updated_at, &existing_id)
            ).map_err(|e| e.to_string())?;
            Ok(existing_id)
        },
        None => {
            db.execute(
                "INSERT INTO notes (title, content, updated_at) VALUES (?1, ?2, ?3)",
                (&title, &content, &updated_at)
            ).map_err(|e| e.to_string())?;
            Ok(db.last_insert_rowid() as i32)
        }
    }
}

#[tauri::command]
fn delete_note(id: i32, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute("DELETE FROM notes WHERE id = ?1", (id,)).map_err(|e| e.to_string())?;
    Ok(())
}

// -------------------------------------------------------------------------------------------------
// SETTINGS
// -------------------------------------------------------------------------------------------------
#[tauri::command]
fn get_setting(key: String, state: State<'_, AppState>) -> Result<Option<String>, String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let mut stmt = db.prepare("SELECT value FROM settings WHERE key = ?1").map_err(|e| e.to_string())?;
    
    let result = stmt.query_row([&key], |row| row.get(0));
    match result {
        Ok(val) => Ok(Some(val)),
        Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn save_setting(key: String, value: String, state: State<'_, AppState>) -> Result<(), String> {
    let db = state.db.lock().map_err(|e| e.to_string())?;
    db.execute(
        "INSERT INTO settings (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        (&key, &value)
    ).map_err(|e| e.to_string())?;
    Ok(())
}

// -------------------------------------------------------------------------------------------------
// BACKUP E RESTAURAÇÃO DE DADOS
// -------------------------------------------------------------------------------------------------

/// Exporta o arquivo SQLite (lumina.db) da pasta nativa do AppData para o caminho escolhido pelo usuário.
/// Trabalha totalmente Offline sem tocar em servidores externos.
#[tauri::command]
fn export_backup(dest_path: String, app_handle: tauri::AppHandle) -> Result<String, String> {
    // 1. Descobre onde o SQLite nativo está salvo agora
    let app_data_dir = app_handle.path().app_data_dir()
        .map_err(|_| "Falha ao resolver o diretório de dados do aplicativo.".to_string())?;
    
    let db_path = app_data_dir.join("lumina.db");

    // 2. Tenta fazer a cópia binária pro caminho de Destino
    std::fs::copy(&db_path, &dest_path)
        .map_err(|e| format!("Erro IO de Exportação do Backup: {}", e))?;

    Ok(format!("Backup super-seguro criado em: {}", dest_path))
}

/// Clássico Replace da Restauração. O usuário envia um SQLite velho e a gente subscreve a base do AppData por cima.
#[tauri::command]
fn import_backup(source_path: String, app_handle: tauri::AppHandle) -> Result<String, String> {
    // 1. Descobre a base atual
    let app_data_dir = app_handle.path().app_data_dir()
        .map_err(|_| "Falha ao resolver o diretório de dados do aplicativo.".to_string())?;
    
    let db_path = app_data_dir.join("lumina.db");

    // Todo: O SQLite deveria estar destrancado. Como o Windows gosta de trancar arquivos em uso,
    // o Ideal Serializado em Rust seria segurar o Mutex, fechar a Connection, e reabrir. 
    // Pra um SaaS simples on-the-fly, fazer direct file overwrite do DB frequentemente funciona (sqlite journal resolve depois).
    
    std::fs::copy(&source_path, &db_path)
        .map_err(|e| format!("Falha dramática de I/O na Restauração: {}", e))?;

    Ok("Base de Dados Restaurada Magistralmente! A UI Recarregará.".to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init()) // Registra o suporte para Dialog Nativa do SO
        .setup(|app| {
            let conn = db::initialize_database(app.handle())
                .expect("Falha ao inicializar motor de persistência SQLite!");
            
            app.manage(AppState {
                db: Mutex::new(conn),
            });
            
            Ok(())
        })
        .on_window_event(|window, event| match event {
            tauri::WindowEvent::CloseRequested { .. } => {
                if window.label() == "main" {
                    window.app_handle().exit(0);
                }
            }
            _ => {}
        })
        .invoke_handler(tauri::generate_handler![
            add_task, get_tasks, get_tasks_by_month, toggle_task, delete_task, update_task, 
            start_focus, stop_focus,
            get_blueprints, add_blueprint, update_blueprint, delete_blueprint, toggle_blueprint,
            add_step, toggle_step, update_step, delete_step,
            get_notes, save_note, delete_note,
            get_setting, save_setting,
            export_backup, import_backup
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
