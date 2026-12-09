use tauri::Manager;
use std::process::Command;

#[tauri::command]
fn get_machine_id() -> String {
    #[cfg(target_os = "windows")]
    {
        if let Ok(output) = Command::new("wmic").args(&["csproduct", "get", "uuid"]).output() {
            let result = String::from_utf8_lossy(&output.stdout);
            let lines: Vec<&str> = result.lines().collect();
            if lines.len() >= 2 {
                return lines[1].trim().to_string();
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        if let Ok(output) = Command::new("ioreg").args(&["-rd1", "-c", "IOPlatformExpertDevice"]).output() {
            let result = String::from_utf8_lossy(&output.stdout);
            for line in result.lines() {
                if line.contains("IOPlatformUUID") {
                    if let Some(uuid) = line.split('=').last() {
                        return uuid.replace('"', "").trim().to_string();
                    }
                }
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(id) = std::fs::read_to_string("/etc/machine-id") {
            return id.trim().to_string();
        }
        if let Ok(id) = std::fs::read_to_string("/var/lib/dbus/machine-id") {
            return id.trim().to_string();
        }
    }

    "unknown_machine".to_string()
}

#[derive(serde::Serialize, serde::Deserialize, Clone, Debug)]
pub struct PortablePayload {
    pub is_portable: bool,
    pub data_json: Option<String>,
    pub api_key: Option<String>,
    pub portable_path: Option<String>,
}

fn get_portable_dir() -> Option<std::path::PathBuf> {
    #[cfg(target_os = "linux")]
    {
        if let Ok(appimage) = std::env::var("APPIMAGE") {
            let p = std::path::Path::new(&appimage);
            if let Some(parent) = p.parent() {
                if parent.exists() {
                    return Some(parent.to_path_buf());
                }
            }
        }
    }
    // Также destek: çalıştırılabilir dosya yanında .sinif_asistani_tasinabilir varsa
    if let Ok(exe_path) = std::env::current_exe() {
        if let Some(parent) = exe_path.parent() {
            let marker = parent.join(".sinif_asistani_tasinabilir");
            if marker.exists() {
                return Some(parent.to_path_buf());
            }
        }
    }
    None
}

fn get_portable_data_file() -> Option<std::path::PathBuf> {
    get_portable_dir().map(|dir| dir.join(".sinif_asistani_tasinabilir").join("sinif_asistani_veriler.json"))
}

#[tauri::command]
fn get_portable_info() -> PortablePayload {
    let dir = get_portable_dir();
    let is_portable = dir.is_some();
    let portable_path = dir.map(|p| p.to_string_lossy().to_string());
    PortablePayload {
        is_portable,
        data_json: None,
        api_key: None,
        portable_path,
    }
}

#[tauri::command]
fn load_portable_data() -> Result<PortablePayload, String> {
    let dir = get_portable_dir();
    let is_portable = dir.is_some();
    let portable_path = dir.as_ref().map(|p| p.to_string_lossy().to_string());

    if let Some(file_path) = get_portable_data_file() {
        if file_path.exists() {
            if let Ok(content) = std::fs::read_to_string(&file_path) {
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
                    let data_json = json.get("sinif_asistani_data").and_then(|v| v.as_str()).map(|s| s.to_string());
                    let api_key = json.get("sinif_asistani_gemini_api_key").and_then(|v| v.as_str()).map(|s| s.to_string());
                    return Ok(PortablePayload {
                        is_portable,
                        data_json,
                        api_key,
                        portable_path,
                    });
                }
            }
        }
    }

    Ok(PortablePayload {
        is_portable,
        data_json: None,
        api_key: None,
        portable_path,
    })
}

#[tauri::command]
fn save_portable_data(data_json: String, api_key: String) -> Result<bool, String> {
    if let Some(dir) = get_portable_dir() {
        let folder = dir.join(".sinif_asistani_tasinabilir");
        if !folder.exists() {
            let _ = std::fs::create_dir_all(&folder);
        }
        let file_path = folder.join("sinif_asistani_veriler.json");
        let now_sec = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);

        let json_obj = serde_json::json!({
            "version": "1.0.27",
            "updated_at": now_sec,
            "sinif_asistani_data": data_json,
            "sinif_asistani_gemini_api_key": api_key,
        });

        if let Ok(serialized) = serde_json::to_string_pretty(&json_obj) {
            if std::fs::write(&file_path, serialized).is_ok() {
                return Ok(true);
            }
        }
    }
    Ok(false)
}

fn write_file_atomic(target_path: &std::path::Path, content: &str) -> bool {
    let tmp_path = target_path.with_extension("json.tmp");
    if std::fs::write(&tmp_path, content).is_ok() {
        if std::fs::rename(&tmp_path, target_path).is_ok() {
            return true;
        }
        let _ = std::fs::remove_file(&tmp_path);
    }
    std::fs::write(target_path, content).is_ok()
}

#[derive(serde::Serialize)]
struct DesktopBackupFileInfo {
    file_name: String,
    updated_at: u64,
    size_bytes: u64,
}

#[tauri::command]
fn save_desktop_data(
    app: tauri::AppHandle,
    data_json: String,
    api_key: String,
    date_key: Option<String>,
    slot_key: Option<String>,
) -> Result<bool, String> {
    if data_json.trim().is_empty() {
        return Ok(false);
    }
    if let Ok(app_dir) = app.path().app_data_dir() {
        if !app_dir.exists() {
            let _ = std::fs::create_dir_all(&app_dir);
        }
        let file_path = app_dir.join("sinif_asistani_veriler.json");
        let backup_path = app_dir.join("sinif_asistani_veriler.bak");

        let now_sec = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);

        let json_obj = serde_json::json!({
            "version": env!("CARGO_PKG_VERSION"),
            "updated_at": now_sec,
            "sinif_asistani_data": data_json,
            "sinif_asistani_gemini_api_key": api_key,
        });

        if let Ok(serialized) = serde_json::to_string_pretty(&json_obj) {
            // Mevcut sağlam dosya varsa ve geçerli JSON içeriyorsa önce .bak yedeği al
            if file_path.exists() {
                if let Ok(existing_content) = std::fs::read_to_string(&file_path) {
                    if existing_content.len() > 100 && serde_json::from_str::<serde_json::Value>(&existing_content).is_ok() {
                        let _ = std::fs::copy(&file_path, &backup_path);
                    }
                }
            }
            if write_file_atomic(&file_path, &serialized) {
                // Günlük Akıllı Paketleme Klasörü (gunluk_yedekler)
                if let Some(ref d_key) = date_key {
                    let backups_dir = app_dir.join("gunluk_yedekler");
                    if !backups_dir.exists() {
                        let _ = std::fs::create_dir_all(&backups_dir);
                    }

                    // 1. Gün Başı Yedeği (Base) - Günün ilk kaydı, yoksa oluştur
                    let base_file = backups_dir.join(format!("yedek_{}_gun_basi.json", d_key));
                    if !base_file.exists() {
                        let _ = write_file_atomic(&base_file, &serialized);
                    }

                    // 1b. Saat Dilimi Ara Yedeği (Slot) - Gün içi zaman dilimi kayıplarını önler
                    if let Some(ref s_key) = slot_key {
                        let clean_slot: String = s_key.chars().filter(|c| c.is_alphanumeric() || *c == '-').collect();
                        if !clean_slot.is_empty() {
                            let slot_file = backups_dir.join(format!("yedek_{}_saat_{}.json", d_key, clean_slot));
                            let _ = write_file_atomic(&slot_file, &serialized);
                        }
                    }

                    // 2. Gün Sonu / Güncel Kapanış Yedeği (Latest) - Gün boyunca güncellenir
                    let latest_file = backups_dir.join(format!("yedek_{}_kapanis.json", d_key));
                    let _ = write_file_atomic(&latest_file, &serialized);

                    // 3. Son 10 Aktif Günlük Rotasyon (Eski günleri temizle)
                    if let Ok(entries) = std::fs::read_dir(&backups_dir) {
                        let mut dates: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();
                        let mut files: Vec<(String, std::path::PathBuf)> = Vec::new();

                        for entry in entries.flatten() {
                            let name = entry.file_name().to_string_lossy().to_string();
                            if name.starts_with("yedek_") && name.ends_with(".json") {
                                let parts: Vec<&str> = name.split('_').collect();
                                if parts.len() >= 2 {
                                    let dt = parts[1].to_string();
                                    dates.insert(dt.clone());
                                    files.push((dt, entry.path()));
                                }
                            }
                        }

                        if dates.len() > 10 {
                            let dates_vec: Vec<String> = dates.into_iter().collect();
                            let to_remove_count = dates_vec.len() - 10;
                            let remove_dates: std::collections::HashSet<String> = dates_vec.into_iter().take(to_remove_count).collect();
                            for (dt, path) in files {
                                if remove_dates.contains(&dt) {
                                    let _ = std::fs::remove_file(path);
                                }
                            }
                        }
                    }
                }

                return Ok(true);
            }
        }
    }
    Ok(false)
}

#[tauri::command]
fn list_desktop_backups(app: tauri::AppHandle) -> Result<Vec<DesktopBackupFileInfo>, String> {
    let mut result: Vec<DesktopBackupFileInfo> = Vec::new();
    if let Ok(app_dir) = app.path().app_data_dir() {
        let backups_dir = app_dir.join("gunluk_yedekler");
        if backups_dir.exists() {
            if let Ok(entries) = std::fs::read_dir(&backups_dir) {
                for entry in entries.flatten() {
                    let path = entry.path();
                    let name = entry.file_name().to_string_lossy().to_string();
                    if name.starts_with("yedek_") && name.ends_with(".json") {
                        if let Ok(meta) = std::fs::metadata(&path) {
                            let updated_at = meta
                                .modified()
                                .ok()
                                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                                .map(|d| d.as_secs())
                                .unwrap_or(0);
                            result.push(DesktopBackupFileInfo {
                                file_name: name,
                                updated_at,
                                size_bytes: meta.len(),
                            });
                        }
                    }
                }
            }
        }
    }
    result.sort_by(|a, b| b.file_name.cmp(&a.file_name));
    Ok(result)
}

#[tauri::command]
fn load_desktop_backup_file(app: tauri::AppHandle, file_name: String) -> Result<Option<String>, String> {
    if file_name.contains("..") || file_name.contains('/') || file_name.contains('\\') {
        return Err("Geçersiz yedek dosya adı".to_string());
    }
    if let Ok(app_dir) = app.path().app_data_dir() {
        let target_path = if file_name == "sinif_asistani_veriler.bak" {
            app_dir.join("sinif_asistani_veriler.bak")
        } else {
            app_dir.join("gunluk_yedekler").join(&file_name)
        };
        if target_path.exists() {
            if let Ok(content) = std::fs::read_to_string(&target_path) {
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
                    if let Some(data) = json.get("sinif_asistani_data").and_then(|v| v.as_str()) {
                        if !data.trim().is_empty() {
                            return Ok(Some(data.to_string()));
                        }
                    }
                }
            }
        }
    }
    Ok(None)
}

#[tauri::command]
fn load_desktop_data(app: tauri::AppHandle) -> Result<Option<String>, String> {
    if let Ok(app_dir) = app.path().app_data_dir() {
        let file_path = app_dir.join("sinif_asistani_veriler.json");
        let backup_path = app_dir.join("sinif_asistani_veriler.bak");

        // 1. Önce ana dosyayı kontrol et
        if file_path.exists() {
            if let Ok(content) = std::fs::read_to_string(&file_path) {
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
                    if let Some(data) = json.get("sinif_asistani_data").and_then(|v| v.as_str()) {
                        if !data.trim().is_empty() {
                            return Ok(Some(content));
                        }
                    }
                }
            }
        }

        // 2. Ana dosya boş veya bozulmuşsa yedek dosyadan kurtar
        if backup_path.exists() {
            if let Ok(content) = std::fs::read_to_string(&backup_path) {
                if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
                    if let Some(data) = json.get("sinif_asistani_data").and_then(|v| v.as_str()) {
                        if !data.trim().is_empty() {
                            return Ok(Some(content));
                        }
                    }
                }
            }
        }

        // 3. Günlük yedekler klasöründen en son geçerli yedeği kurtar
        let backups_dir = app_dir.join("gunluk_yedekler");
        if backups_dir.exists() {
            if let Ok(entries) = std::fs::read_dir(&backups_dir) {
                let mut backup_files: Vec<std::path::PathBuf> = entries
                    .flatten()
                    .map(|e| e.path())
                    .filter(|p| {
                        let name = p.file_name().unwrap_or_default().to_string_lossy();
                        name.starts_with("yedek_") && name.ends_with(".json")
                    })
                    .collect();
                // Ada göre ters sırala (en yeni tarih en başta)
                backup_files.sort_by(|a, b| b.file_name().cmp(&a.file_name()));

                for b_file in backup_files {
                    if let Ok(content) = std::fs::read_to_string(&b_file) {
                        if let Ok(json) = serde_json::from_str::<serde_json::Value>(&content) {
                            if let Some(data) = json.get("sinif_asistani_data").and_then(|v| v.as_str()) {
                                if !data.trim().is_empty() {
                                    return Ok(Some(content));
                                }
                            }
                        }
                    }
                }
            }
        }
    }
    Ok(None)
}

#[tauri::command]
fn open_app_data_dir(app: tauri::AppHandle) -> Result<String, String> {
    if let Ok(app_dir) = app.path().app_data_dir() {
        if !app_dir.exists() {
            let _ = std::fs::create_dir_all(&app_dir);
        }
        let path_str = app_dir.to_string_lossy().to_string();

        #[cfg(target_os = "windows")]
        {
            let _ = Command::new("explorer").arg(&path_str).spawn();
        }
        #[cfg(target_os = "macos")]
        {
            let _ = Command::new("open").arg(&path_str).spawn();
        }
        #[cfg(target_os = "linux")]
        {
            let _ = Command::new("xdg-open").arg(&path_str).spawn();
        }

        return Ok(path_str);
    }
    Err("Uygulama klasörü bulunamadı".to_string())
}

#[derive(serde::Serialize)]
struct ZKitapScannedItem {
    name: String,
    path: String,
    ext: String,
    size_bytes: u64,
    folder_name: String,
}

#[tauri::command]
fn pick_zkitap_file() -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Title = 'Z-Kitap Dosyası Seçin'
$dlg.Filter = 'Z-Kitap & PDF Dosyaları (*.exe;*.pdf;*.fernus;*.frns;*.lnk)|*.exe;*.pdf;*.fernus;*.frns;*.lnk|Tüm Dosyalar (*.*)|*.*'
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    Write-Output $dlg.FileName
}
"#;
        let output = Command::new("powershell")
            .args(&["-NoProfile", "-STA", "-Command", script])
            .output()
            .map_err(|e| format!("Dosya seçici açılamadı: {}", e))?;
        let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if selected.is_empty() {
            return Ok(None);
        }
        return Ok(Some(selected));
    }

    #[cfg(target_os = "macos")]
    {
        let output = Command::new("osascript")
            .args(&[
                "-e",
                "try\nPOSIX path of (choose file with prompt \"Z-Kitap veya PDF dosyası seçin\")\non error\n\"\"\nend try",
            ])
            .output()
            .map_err(|e| format!("Dosya seçici açılamadı: {}", e))?;
        let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if selected.is_empty() {
            return Ok(None);
        }
        return Ok(Some(selected));
    }

    #[cfg(target_os = "linux")]
    {
        // Pardus / ETAP üzerinde önce zenity, yoksa kdialog dene
        if let Ok(output) = Command::new("zenity")
            .args(&[
                "--file-selection",
                "--title=Z-Kitap Dosyası Seçin",
                "--file-filter=Z-Kitap ve PDF | *.AppImage *.appimage *.fernus *.frns *.exe *.pdf *.desktop *.sh",
                "--file-filter=Tüm Dosyalar | *",
            ])
            .output()
        {
            if output.status.success() {
                let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
                return Ok(if selected.is_empty() { None } else { Some(selected) });
            }
            return Ok(None);
        }

        if let Ok(output) = Command::new("kdialog")
            .args(&[
                "--getopenfilename",
                ".",
                "*.AppImage *.appimage *.fernus *.frns *.exe *.pdf *.desktop *.sh | Z-Kitap ve PDF",
            ])
            .output()
        {
            if output.status.success() {
                let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
                return Ok(if selected.is_empty() { None } else { Some(selected) });
            }
            return Ok(None);
        }

        return Err("Dosya seçici (zenity/kdialog) bulunamadı. Dosya yolunu elle yapıştırabilirsiniz.".to_string());
    }

    #[allow(unreachable_code)]
    Ok(None)
}

#[tauri::command]
fn pick_zkitap_folder() -> Result<Option<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let script = r#"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$dlg = New-Object System.Windows.Forms.FolderBrowserDialog
$dlg.Description = 'Z-Kitapların Bulunduğu Klasörü (veya USB Belleği) Seçin'
if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {
    Write-Output $dlg.SelectedPath
}
"#;
        let output = Command::new("powershell")
            .args(&["-NoProfile", "-STA", "-Command", script])
            .output()
            .map_err(|e| format!("Klasör seçici açılamadı: {}", e))?;
        let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if selected.is_empty() {
            return Ok(None);
        }
        return Ok(Some(selected));
    }

    #[cfg(target_os = "macos")]
    {
        let output = Command::new("osascript")
            .args(&[
                "-e",
                "try\nPOSIX path of (choose folder with prompt \"Z-Kitap klasörünü seçin\")\non error\n\"\"\nend try",
            ])
            .output()
            .map_err(|e| format!("Klasör seçici açılamadı: {}", e))?;
        let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
        if selected.is_empty() {
            return Ok(None);
        }
        return Ok(Some(selected));
    }

    #[cfg(target_os = "linux")]
    {
        if let Ok(output) = Command::new("zenity")
            .args(&["--file-selection", "--directory", "--title=Z-Kitap Klasörü Seçin"])
            .output()
        {
            if output.status.success() {
                let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
                return Ok(if selected.is_empty() { None } else { Some(selected) });
            }
            return Ok(None);
        }

        if let Ok(output) = Command::new("kdialog")
            .args(&["--getexistingdirectory", "."])
            .output()
        {
            if output.status.success() {
                let selected = String::from_utf8_lossy(&output.stdout).trim().to_string();
                return Ok(if selected.is_empty() { None } else { Some(selected) });
            }
            return Ok(None);
        }

        return Err("Klasör seçici (zenity/kdialog) bulunamadı.".to_string());
    }

    #[allow(unreachable_code)]
    Ok(None)
}

fn scan_zkitap_dir_recursive(
    dir: &std::path::Path,
    depth: u8,
    max_depth: u8,
    out: &mut Vec<ZKitapScannedItem>,
) {
    if depth > max_depth || out.len() >= 150 {
        return;
    }
    let entries = match std::fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    const SKIP_DIRS: &[&str] = &[
        "node_modules", "assets", "resources", "locales", "lib", "libs",
        "__macosx", ".git", "cache", "temp", "tmp", "swiftshader", "gpu",
        "system32", "windows", "programdata",
    ];
    const SKIP_FILE_HINTS: &[&str] = &[
        "unins000", "uninstall", "vcredist", "crashpad", "elevate",
        "update.exe", "updater.exe", "squirrel", "helper", "createdump",
    ];
    const ALLOWED_EXTS: &[&str] = &[
        "exe", "appimage", "fernus", "frns", "desktop", "pdf", "lnk", "sh",
    ];

    for entry in entries.flatten() {
        if out.len() >= 150 {
            break;
        }
        let path = entry.path();
        let file_name = entry.file_name().to_string_lossy().to_string();
        if file_name.starts_with('.') {
            continue;
        }
        let lower_name = file_name.to_lowercase();

        if path.is_dir() {
            // macOS .app paketlerini tek öğe olarak ekle
            if lower_name.ends_with(".app") {
                let stem = path
                    .file_stem()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_else(|| file_name.clone());
                let folder_name = dir
                    .file_name()
                    .map(|s| s.to_string_lossy().to_string())
                    .unwrap_or_default();
                out.push(ZKitapScannedItem {
                    name: stem,
                    path: path.to_string_lossy().to_string(),
                    ext: "app".to_string(),
                    size_bytes: 0,
                    folder_name,
                });
                continue;
            }
            if SKIP_DIRS.iter().any(|d| *d == lower_name) {
                continue;
            }
            scan_zkitap_dir_recursive(&path, depth + 1, max_depth, out);
        } else if path.is_file() {
            let ext = path
                .extension()
                .map(|e| e.to_string_lossy().to_lowercase())
                .unwrap_or_default();
            if !ALLOWED_EXTS.contains(&ext.as_str()) {
                continue;
            }
            if SKIP_FILE_HINTS.iter().any(|hint| lower_name.contains(hint)) {
                continue;
            }
            let size_bytes = entry.metadata().map(|m| m.len()).unwrap_or(0);
            let stem = path
                .file_stem()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_else(|| file_name.clone());
            let folder_name = dir
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
                .unwrap_or_default();

            out.push(ZKitapScannedItem {
                name: stem,
                path: path.to_string_lossy().to_string(),
                ext,
                size_bytes,
                folder_name,
            });
        }
    }
}

#[tauri::command]
fn scan_zkitap_folder(folder_path: String) -> Result<Vec<ZKitapScannedItem>, String> {
    let root = std::path::PathBuf::from(folder_path.trim());
    if !root.exists() || !root.is_dir() {
        return Err("Seçilen klasör bulunamadı.".to_string());
    }
    let mut items = Vec::new();
    scan_zkitap_dir_recursive(&root, 0, 3, &mut items);
    items.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(items)
}

#[tauri::command]
fn check_zkitap_paths_exist(paths: Vec<String>) -> Vec<bool> {
    paths
        .into_iter()
        .map(|p| {
            let trimmed = p.trim();
            !trimmed.is_empty() && std::path::Path::new(trimmed).exists()
        })
        .collect()
}

#[tauri::command]
fn launch_zkitap_file(file_path: String) -> Result<String, String> {
    let trimmed = file_path.trim();
    if trimmed.is_empty() {
        return Err("Dosya yolu boş.".to_string());
    }
    let path = std::path::PathBuf::from(trimmed);
    if !path.exists() {
        return Err("Z-Kitap dosyası bulunamadı. USB bellek takılı olmayabilir veya dosya taşınmış olabilir.".to_string());
    }

    #[allow(unused_variables)]
    let ext = path
        .extension()
        .map(|e| e.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    #[allow(unused_variables)]
    let parent_dir = path.parent().map(|p| p.to_path_buf());

    #[cfg(target_os = "windows")]
    {
        if ext == "exe" {
            let mut cmd = Command::new(&path);
            if let Some(ref pdir) = parent_dir {
                cmd.current_dir(pdir);
            }
            if cmd.spawn().is_ok() {
                return Ok("Z-Kitap başlatıldı.".to_string());
            }
        }
        let mut cmd = Command::new("cmd");
        cmd.args(&["/c", "start", "", trimmed]);
        if let Some(ref pdir) = parent_dir {
            cmd.current_dir(pdir);
        }
        cmd.spawn()
            .map_err(|e| format!("Dosya başlatılamadı: {}", e))?;
        return Ok("Z-Kitap başlatıldı.".to_string());
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Dosya açılamadı: {}", e))?;
        return Ok("Z-Kitap başlatıldı.".to_string());
    }

    #[cfg(target_os = "linux")]
    {
        use std::os::unix::fs::PermissionsExt;

        if ext == "exe" {
            // Pardus/Linux üzerinde .exe için Wine varsa onunla başlat, yoksa net rehber mesajı ver
            let mut wine_cmd = Command::new("wine");
            wine_cmd.arg(&path);
            if let Some(ref pdir) = parent_dir {
                wine_cmd.current_dir(pdir);
            }
            match wine_cmd.spawn() {
                Ok(_) => return Ok("Z-Kitap Wine üzerinden başlatıldı.".to_string()),
                Err(_) => {
                    return Err("Bu dosya Windows (.exe) formatında. Pardus/ETAP tahtalarda yayınevinin Linux/Pardus (.AppImage veya .fernus) sürümünü ya da Web Z-Kitap sekmesini kullanmanız önerilir.".to_string());
                }
            }
        }

        if ext == "appimage" || ext == "sh" || ext.is_empty() {
            // Çalıştırma izni (chmod +x) eksikse otomatik tanımla
            if let Ok(meta) = std::fs::metadata(&path) {
                let mut perms = meta.permissions();
                let mode = perms.mode();
                if mode & 0o111 == 0 {
                    perms.set_mode(mode | 0o755);
                    let _ = std::fs::set_permissions(&path, perms);
                }
            }
            let mut cmd = Command::new(&path);
            if let Some(ref pdir) = parent_dir {
                cmd.current_dir(pdir);
            }
            if cmd.spawn().is_ok() {
                return Ok("Z-Kitap başlatıldı.".to_string());
            }
        }

        let mut open_cmd = Command::new("xdg-open");
        open_cmd.arg(&path);
        if let Some(ref pdir) = parent_dir {
            open_cmd.current_dir(pdir);
        }
        open_cmd
            .spawn()
            .map_err(|e| format!("Z-Kitap başlatılamadı: {}", e))?;
        return Ok("Z-Kitap başlatıldı.".to_string());
    }

    #[allow(unreachable_code)]
    Ok("Z-Kitap başlatıldı.".to_string())
}

#[tauri::command]
fn read_local_pdf_bytes(file_path: String) -> Result<tauri::ipc::Response, String> {
    let trimmed = file_path.trim();
    let path = std::path::PathBuf::from(trimmed);
    if !path.exists() || !path.is_file() {
        return Err("PDF dosyası bulunamadı. USB bellek takılı olmayabilir veya dosya taşınmış olabilir.".to_string());
    }
    let meta = std::fs::metadata(&path).map_err(|e| format!("Dosya okunamadı: {}", e))?;
    if meta.len() > 160 * 1024 * 1024 {
        return Err("PDF dosyası 160 MB sınırını aşıyor. Harici PDF okuyucuda açabilirsiniz.".to_string());
    }
    let bytes = std::fs::read(&path).map_err(|e| format!("PDF içeriği okunamadı: {}", e))?;
    Ok(tauri::ipc::Response::new(bytes))
}

static LAST_ZKITAP_DETECTED_BOOK: std::sync::OnceLock<std::sync::Mutex<String>> =
    std::sync::OnceLock::new();

#[tauri::command]
fn open_zkitap_webview(
    app: tauri::AppHandle,
    url: String,
    title: String,
    auto_open_book: Option<String>,
) -> Result<bool, String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("http://") && !trimmed.starts_with("https://") {
        return Err("Geçerli bir web adresi (https://...) girilmelidir.".to_string());
    }
    let parsed_url = tauri::Url::parse(trimmed)
        .map_err(|e| format!("Geçersiz web adresi: {}", e))?;

    let win_title = if title.trim().is_empty() {
        "Z-Kitap Web Görüntüleyici".to_string()
    } else {
        format!("Z-Kitap — {}", title.trim())
    };

    let target_book_str = auto_open_book
        .unwrap_or_default()
        .trim()
        .to_string();
    let target_book_json = serde_json::to_string(&target_book_str)
        .unwrap_or_else(|_| "\"\"".to_string());

    if let Ok(mut guard) = LAST_ZKITAP_DETECTED_BOOK
        .get_or_init(|| std::sync::Mutex::new(String::new()))
        .lock()
    {
        *guard = target_book_str.clone();
    }

    // Eğer pencere zaten açıksa: özel kitap otomatik açma varsa taze init_script için pencereyi yenile,
    // yoksa doğrudan yönlendirip odakla (oturum/çerezler ortak profilde korunduğu için giriş düşmez)
    if let Some(existing) = app.get_webview_window("zkitap-web-viewer") {
        if target_book_str.is_empty() {
            let _ = existing.set_title(&win_title);
            let _ = existing.navigate(parsed_url);
            let _ = existing.unminimize();
            let _ = existing.show();
            let _ = existing.set_focus();
            return Ok(true);
        } else {
            let _ = existing.close();
            std::thread::sleep(std::time::Duration::from_millis(120));
        }
    }

    let init_script = format!(
        r#"
(function() {{
  if (window.__SA_ZKITAP_BRIDGE__) return;
  window.__SA_ZKITAP_BRIDGE__ = true;

  const TARGET_BOOK = {target_book_json};
  const IGNORE_LABELS = new Set([
    'geri', 'ileri', 'kalem', 'silgi', 'vurgu', 'fırça', 'alan seç', 'şekiller',
    'metin', 'boyut', 'renk', 'geri al', 'ileri al', 'yakınlaştır', 'uzaklaştır',
    'döndür', 'temizle', 'hareket', 'içindekiler', 'aktiviteler', 'tahta',
    'uygulamalar', 'tam ekran', 'kapat', 'çıkış', 'giriş', 'giriş yap',
    'tarayıcı uygulamasını aç', 'mac uygulamasını indir', 'windows uygulamasını indir',
    'pardus uygulamasını indir', 'hakkımızda', 'sıkça sorulan sorular', 'iletişim'
  ]);

  function norm(str) {{
    return String(str || '')
      .replace(/[✓✔×✕✖]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLocaleLowerCase('tr-TR');
  }}

  function cleanBookTitle(str) {{
    return String(str || '')
      .replace(/[✓✔×✕✖]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }}

  function setDetectedBookTitle(raw) {{
    const cleaned = cleanBookTitle(raw);
    if (!cleaned || cleaned.length < 4 || cleaned.length > 90) return;
    if (IGNORE_LABELS.has(cleaned.toLocaleLowerCase('tr-TR'))) return;
    window.__SA_DETECTED_BOOK__ = cleaned;
    try {{
      if (window.top === window) {{
        document.title = '__SA_BOOK__:' + cleaned;
      }} else if (window.top && typeof window.top.postMessage === 'function') {{
        window.top.postMessage({{ type: '__SA_BOOK_TITLE__', title: cleaned }}, '*');
      }}
    }} catch (e) {{}}
  }}

  if (window.top === window) {{
    window.addEventListener('message', function(ev) {{
      if (ev && ev.data && ev.data.type === '__SA_BOOK_TITLE__' && ev.data.title) {{
        window.__SA_DETECTED_BOOK__ = ev.data.title;
        try {{ document.title = '__SA_BOOK__:' + ev.data.title; }} catch (e) {{}}
      }}
    }});
  }}

  // Flutter Web (CanvasKit) kullanılıyorsa erişilebilirlik (semantics) ağacını etkinleştir
  function ensureSemanticsEnabled() {{
    try {{
      const ph = document.querySelector('flt-semantics-placeholder');
      if (ph && !ph.__saClicked) {{
        ph.__saClicked = true;
        ph.click();
      }}
    }} catch (e) {{}}
  }}
  setInterval(ensureSemanticsEnabled, 1200);

  function collectAllElements(root, out) {{
    try {{
      const list = root.querySelectorAll('*');
      for (let i = 0; i < list.length; i++) {{
        const el = list[i];
        out.push(el);
        if (el.shadowRoot) {{
          collectAllElements(el.shadowRoot, out);
        }}
      }}
    }} catch (e) {{}}
  }}

  // 1. Z-Kitap portallarında "Tarayıcı Uygulamasını Aç" gibi target="_blank" / window.open() çağrıları
  // WebView tarafından sessizce engellenmesin; aynı Z-Kitap penceresinde açılsın.
  const origOpen = window.open;
  window.open = function(url, target, features) {{
    try {{
      if (url && typeof url === 'string' && !url.startsWith('javascript:')) {{
        const resolved = new URL(url, window.location.href).href;
        window.location.href = resolved;
        return window;
      }}
    }} catch (e) {{}}
    return origOpen ? origOpen.apply(this, arguments) : null;
  }};

  document.addEventListener('click', function(e) {{
    // Açılan/tıklanan kitap adını takip et (SPA kütüphanelerde URL değişmese bile kitap adını yakala)
    try {{
      const el = e.target;
      if (el && el.closest) {{
        const candidate = el.closest('[data-book-title], [title], .book-card, .kitap, .card, li, button, a, div');
        if (candidate) {{
          const attrTitle = candidate.getAttribute && (candidate.getAttribute('data-book-title') || candidate.getAttribute('title'));
          if (attrTitle && attrTitle.length >= 4 && attrTitle.length <= 90) {{
            setDetectedBookTitle(attrTitle);
          }} else {{
            const txt = (el.innerText || candidate.innerText || '').split('\n').map(s => s.trim()).filter(Boolean)[0] || '';
            if (txt.length >= 4 && txt.length <= 85) {{
              setDetectedBookTitle(txt);
            }}
          }}
        }}
      }}
    }} catch (err) {{}}

    const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    if (a.getAttribute('target') === '_blank') {{
      e.preventDefault();
      try {{
        window.location.href = new URL(href, window.location.href).href;
      }} catch (err) {{
        window.location.href = href;
      }}
    }}
  }}, true);

  document.addEventListener('submit', function(e) {{
    const form = e.target;
    if (form && form.getAttribute && form.getAttribute('target') === '_blank') {{
      form.removeAttribute('target');
    }}
  }}, true);

  // 2. Fernus / Hız benzeri oynatıcılarda üstteki aktif kitap sekmesinden (ör. "✓ TYT Türkçe Soru Bankası V25 ×") kitap adını otomatik oku
  function scanActiveBookTab() {{
    try {{
      const nodes = [];
      collectAllElements(document, nodes);
      for (let i = 0; i < nodes.length; i++) {{
        const n = nodes[i];
        if (!n || !n.getBoundingClientRect) continue;
        const rect = n.getBoundingClientRect();
        if (rect.width < 40 || rect.height < 16 || rect.top < 0 || rect.top > 95) continue;
        const raw = (n.getAttribute && n.getAttribute('aria-label')) || (n.innerText || '');
        const trimmedRaw = String(raw).trim();
        if (!trimmedRaw || trimmedRaw.length < 5 || trimmedRaw.length > 95 || trimmedRaw.includes('\n')) continue;
        const cls = String(n.className || '').toLowerCase();
        if (trimmedRaw.includes('✓') || trimmedRaw.includes('×') || trimmedRaw.includes('✕') || cls.includes('active') || cls.includes('selected')) {{
          setDetectedBookTitle(trimmedRaw);
          return;
        }}
      }}
    }} catch (e) {{}}
  }}
  setInterval(scanActiveBookTab, 1800);

  // 3. Eğer rafa belirli bir kitap adı kaydedildiyse, kütüphane yüklendiğinde o kitabı otomatik bulup aç
  if (TARGET_BOOK && TARGET_BOOK.length >= 3) {{
    const targetNorm = norm(TARGET_BOOK);
    let attempts = 0;
    const maxAttempts = 30;
    const autoTimer = setInterval(function() {{
      attempts++;
      if (attempts > maxAttempts) {{
        clearInterval(autoTimer);
        return;
      }}
      try {{
        ensureSemanticsEnabled();
        if (window.__SA_DETECTED_BOOK__ && norm(window.__SA_DETECTED_BOOK__) === targetNorm) {{
          clearInterval(autoTimer);
          return;
        }}

        const all = [];
        collectAllElements(document, all);
        let bestMatch = null;
        let exactMatch = null;

        for (let i = 0; i < all.length; i++) {{
          const el = all[i];
          if (!el || !el.getBoundingClientRect) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width < 12 || rect.height < 12) continue;
          const rawLabel = (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title'))) || el.innerText || '';
          if (rect.top < 65 && String(rawLabel).includes('×')) continue;

          const textVal = norm(rawLabel);
          if (!textVal || textVal.length > 140) continue;

          if (textVal === targetNorm) {{
            exactMatch = el;
            break;
          }}
          if (!bestMatch && textVal.includes(targetNorm) && el.children.length <= 3) {{
            bestMatch = el;
          }}
        }}

        const chosen = exactMatch || bestMatch;
        if (chosen) {{
          // Kart içindeki gerçek "Aç" / "Kitabı Aç" / "Başlat" butonunu bul
          let openBtn = null;
          let container = chosen;
          for (let depth = 0; depth < 6 && container && container !== document.body; depth++) {{
            const btns = container.querySelectorAll('button, a, [role="button"], flt-semantics[role="button"]');
            for (let b = 0; b < btns.length; b++) {{
              const btnTxt = norm((btns[b].getAttribute && btns[b].getAttribute('aria-label')) || btns[b].innerText || '');
              if (btnTxt === 'aç' || btnTxt === 'kitabı aç' || btnTxt === 'başlat' || btnTxt === 'oku' || btnTxt === 'görüntüle') {{
                openBtn = btns[b];
                break;
              }}
            }}
            if (openBtn) break;
            container = container.parentElement;
          }}

          clearInterval(autoTimer);
          const targetEl = openBtn || chosen.closest('a, button, [role="button"]') || chosen;
          targetEl.scrollIntoView({{ block: 'center', behavior: 'instant' }});
          targetEl.click();
          setDetectedBookTitle(TARGET_BOOK);
        }}
      }} catch (err) {{}}
    }}, 650);
  }}
}})();
"#,
        target_book_json = target_book_json
    );

    let app_for_dl = app.clone();
    tauri::WebviewWindowBuilder::new(
        &app,
        "zkitap-web-viewer",
        tauri::WebviewUrl::External(parsed_url),
    )
    .title(&win_title)
    .inner_size(1280.0, 820.0)
    .min_inner_size(800.0, 540.0)
    .center()
    .resizable(true)
    .initialization_script_for_all_frames(init_script)
    .on_document_title_changed(|window, doc_title| {
        if let Some(book_name) = doc_title.strip_prefix("__SA_BOOK__:") {
            let clean = book_name.trim().to_string();
            if !clean.is_empty() {
                if let Ok(mut guard) = LAST_ZKITAP_DETECTED_BOOK
                    .get_or_init(|| std::sync::Mutex::new(String::new()))
                    .lock()
                {
                    *guard = clean.clone();
                }
                let _ = window.set_title(&format!("Z-Kitap — {}", clean));
            }
        }
    })
    .on_download(move |_webview, event| {
        if let tauri::webview::DownloadEvent::Requested { url, destination } = event {
            if let Ok(dl_dir) = app_for_dl.path().download_dir() {
                if let Some(fname) = destination.file_name() {
                    *destination = dl_dir.join(fname);
                }
            }
            let _ = url;
        }
        true
    })
    .build()
    .map_err(|e| format!("Z-Kitap penceresi açılamadı: {}", e))?;

    Ok(true)
}

#[derive(serde::Serialize)]
struct ZKitapWebviewInfo {
    open: bool,
    url: String,
    title: String,
}

#[tauri::command]
fn get_zkitap_webview_info(app: tauri::AppHandle) -> Result<ZKitapWebviewInfo, String> {
    if let Some(win) = app.get_webview_window("zkitap-web-viewer") {
        let url = win.url().map(|u| u.to_string()).unwrap_or_default();
        let detected = LAST_ZKITAP_DETECTED_BOOK
            .get_or_init(|| std::sync::Mutex::new(String::new()))
            .lock()
            .ok()
            .map(|g| g.clone())
            .unwrap_or_default();
        let title = if !detected.is_empty() {
            detected
        } else {
            win.title().unwrap_or_default()
        };
        return Ok(ZKitapWebviewInfo {
            open: true,
            url,
            title,
        });
    }
    Ok(ZKitapWebviewInfo {
        open: false,
        url: String::new(),
        title: String::new(),
    })
}

#[derive(Clone, Debug)]
struct SavedMainWindowState {
    was_fullscreen: bool,
    was_maximized: bool,
    width: f64,
    height: f64,
    x: f64,
    y: f64,
}

static SAVED_MAIN_WIN_STATE: std::sync::OnceLock<std::sync::Mutex<Option<SavedMainWindowState>>> =
    std::sync::OnceLock::new();

#[tauri::command]
fn set_mini_bar_mode(app: tauri::AppHandle, enabled: bool) -> Result<bool, String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Ana pencere bulunamadı.".to_string())?;
    let store = SAVED_MAIN_WIN_STATE.get_or_init(|| std::sync::Mutex::new(None));

    if enabled {
        // Mini çubuğa geçmeden önce ana pencerenin tam ekran / boyut durumunu kaydet
        if let Ok(mut guard) = store.lock() {
            if guard.is_none() {
                let scale = win.scale_factor().unwrap_or(1.0);
                let was_fullscreen = win.is_fullscreen().unwrap_or(false);
                let was_maximized = win.is_maximized().unwrap_or(false);
                let (width, height) = win
                    .inner_size()
                    .map(|s| (s.width as f64 / scale, s.height as f64 / scale))
                    .unwrap_or((1280.0, 800.0));
                let (x, y) = win
                    .outer_position()
                    .map(|p| (p.x as f64 / scale, p.y as f64 / scale))
                    .unwrap_or((80.0, 60.0));

                *guard = Some(SavedMainWindowState {
                    was_fullscreen,
                    was_maximized,
                    width,
                    height,
                    x,
                    y,
                });
            }
        }

        if win.is_fullscreen().unwrap_or(false) {
            let _ = win.set_fullscreen(false);
            std::thread::sleep(std::time::Duration::from_millis(120));
        }
        if win.is_maximized().unwrap_or(false) {
            let _ = win.unmaximize();
        }
        let _ = win.set_min_size(Some(tauri::LogicalSize::new(360.0, 56.0)));
        let _ = win.set_decorations(false);
        let _ = win.set_always_on_top(true);
        let _ = win.set_size(tauri::LogicalSize::new(720.0, 66.0));

        // Ekranın üst-orta kısmına konumlandır
        if let Ok(Some(monitor)) = win.current_monitor() {
            let scale = monitor.scale_factor();
            let mon_w = monitor.size().width as f64 / scale;
            let x = ((mon_w - 720.0) / 2.0).max(16.0);
            let _ = win.set_position(tauri::LogicalPosition::new(x, 14.0));
        }
        let _ = win.show();
        let _ = win.set_focus();
    } else {
        let saved = store.lock().ok().and_then(|mut g| g.take());

        let _ = win.set_always_on_top(false);
        let _ = win.set_decorations(true);
        let _ = win.set_min_size(Some(tauri::LogicalSize::new(900.0, 600.0)));

        // Monitör çalışma alanını hesapla
        let (mon_w, mon_h) = win
            .current_monitor()
            .ok()
            .flatten()
            .map(|m| {
                let sc = m.scale_factor();
                (m.size().width as f64 / sc, m.size().height as f64 / sc)
            })
            .unwrap_or((1280.0, 800.0));

        if let Some(st) = saved {
            if st.was_fullscreen {
                let _ = win.set_size(tauri::LogicalSize::new(mon_w, mon_h));
                let _ = win.set_position(tauri::LogicalPosition::new(0.0, 0.0));
                std::thread::sleep(std::time::Duration::from_millis(80));
                let _ = win.set_fullscreen(true);
            } else if st.was_maximized {
                let _ = win.set_size(tauri::LogicalSize::new(mon_w, (mon_h - 40.0).max(600.0)));
                let _ = win.set_position(tauri::LogicalPosition::new(0.0, 24.0));
                let _ = win.maximize();
            } else {
                let w = st.width.max(960.0);
                let h = st.height.max(640.0);
                let _ = win.set_size(tauri::LogicalSize::new(w, h));
                let _ = win.set_position(tauri::LogicalPosition::new(st.x.max(0.0), st.y.max(0.0)));
            }
        } else {
            let _ = win.set_size(tauri::LogicalSize::new(mon_w, (mon_h - 40.0).max(600.0)));
            let _ = win.set_position(tauri::LogicalPosition::new(0.0, 24.0));
            let _ = win.maximize();
        }

        let _ = win.show();
        let _ = win.set_focus();
    }

    Ok(enabled)
}

#[tauri::command]
fn resize_mini_bar(app: tauri::AppHandle, width: f64, height: f64) -> Result<bool, String> {
    let win = app
        .get_webview_window("main")
        .ok_or_else(|| "Ana pencere bulunamadı.".to_string())?;
    let w = width.clamp(360.0, 960.0);
    let h = height.clamp(56.0, 440.0);
    let _ = win.set_size(tauri::LogicalSize::new(w, h));
    Ok(true)
}

#[tauri::command]
fn start_window_drag(app: tauri::AppHandle) -> Result<bool, String> {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.start_dragging();
    }
    Ok(true)
}

#[tauri::command]
fn open_external_url(url: String) -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        let _ = Command::new("cmd").args(&["/c", "start", "", &url]).spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = Command::new("open").arg(&url).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = Command::new("xdg-open").arg(&url).spawn();
    }
    Ok(true)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            get_machine_id,
            get_portable_info,
            load_portable_data,
            save_portable_data,
            save_desktop_data,
            load_desktop_data,
            list_desktop_backups,
            load_desktop_backup_file,
            open_app_data_dir,
            open_external_url,
            pick_zkitap_file,
            pick_zkitap_folder,
            scan_zkitap_folder,
            check_zkitap_paths_exist,
            launch_zkitap_file,
            read_local_pdf_bytes,
            open_zkitap_webview,
            get_zkitap_webview_info,
            set_mini_bar_mode,
            resize_mini_bar,
            start_window_drag
        ])
        .setup(|app| {
            let _window = app.get_webview_window("main").unwrap();
            // Geliştirme modunda DevTools'u etkinleştir
            #[cfg(debug_assertions)]
            _window.open_devtools();
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Tauri uygulaması başlatılamadı");
}
