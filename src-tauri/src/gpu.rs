//! Linux graphics card choice. WebKitGTK reads these variables only while it
//! starts, so a new choice applies on the next launch.
#![cfg_attr(not(target_os = "linux"), allow(dead_code))]
use std::{fs, path::Path, path::PathBuf};

pub const AUTO: &str = "auto";
pub const SYS: &str = "/sys/class/drm";

pub struct Gpu {
    pub id: String,
    pub name: String,
    driver: String,
}

pub fn dir() -> Option<PathBuf> {
    let base = std::env::var_os("XDG_CONFIG_HOME")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .or_else(|| std::env::var_os("HOME").map(|h| Path::new(&h).join(".config")))?;
    Some(base.join("callofdurniti-launcher"))
}

pub fn list(sys: &Path) -> Vec<Gpu> {
    let mut cards = Vec::new();
    for entry in fs::read_dir(sys).into_iter().flatten().flatten() {
        let file = entry.file_name();
        // card0 is a device, card0-HDMI-A-1 is one of its outputs.
        let Some(number) = file.to_str().and_then(|n| n.strip_prefix("card")) else {
            continue;
        };
        if number.is_empty() || !number.bytes().all(|b| b.is_ascii_digit()) {
            continue;
        }
        let device = entry.path().join("device");
        let uevent = fs::read_to_string(device.join("uevent")).unwrap_or_default();
        let field = |key: &str| uevent.lines().find_map(|l| l.strip_prefix(key));
        let Some(id) = field("PCI_SLOT_NAME=") else {
            continue;
        };
        let vendor = match fs::read_to_string(device.join("vendor"))
            .unwrap_or_default()
            .trim()
        {
            "0x10de" => "NVIDIA",
            "0x1002" => "AMD",
            "0x8086" => "Intel",
            _ => "Graphics",
        };
        let main = fs::read_to_string(device.join("boot_vga")).is_ok_and(|v| v.trim() == "1");
        cards.push(Gpu {
            id: id.into(),
            name: format!(
                "{vendor} {}{}",
                id.trim_start_matches("0000:"),
                if main { " (main)" } else { "" }
            ),
            driver: field("DRIVER=").unwrap_or_default().into(),
        });
    }
    cards.sort_by(|a, b| a.id.cmp(&b.id));
    cards
}

fn variables(card: &Gpu, cards: &[Gpu]) -> Vec<(&'static str, String)> {
    // NVIDIA's own driver uses PRIME offload, Mesa drivers use DRI_PRIME.
    if card.driver == "nvidia" {
        return vec![
            ("__NV_PRIME_RENDER_OFFLOAD", "1".into()),
            ("__GLX_VENDOR_LIBRARY_NAME", "nvidia".into()),
            ("__VK_LAYER_NV_optimus", "NVIDIA_only".into()),
        ];
    }
    let mut set = vec![(
        "DRI_PRIME",
        format!("pci-{}", card.id.replace([':', '.'], "_")),
    )];
    if cards.iter().any(|c| c.driver == "nvidia") {
        set.push(("__GLX_VENDOR_LIBRARY_NAME", "mesa".into()));
        let mesa = "/usr/share/glvnd/egl_vendor.d/50_mesa.json";
        if Path::new(mesa).exists() {
            set.push(("__EGL_VENDOR_LIBRARY_FILENAMES", mesa.into()));
        }
    }
    set
}

pub fn choice(dir: &Path) -> String {
    let saved = fs::read_to_string(dir.join("gpu")).unwrap_or_default();
    match saved.trim() {
        "" => AUTO.into(),
        id => id.into(),
    }
}

pub fn save(dir: &Path, id: &str, cards: &[Gpu]) -> Result<(), String> {
    if id != AUTO && !cards.iter().any(|c| c.id == id) {
        return Err("unknown card".into());
    }
    fs::create_dir_all(dir)
        .and_then(|_| fs::write(dir.join("gpu"), id))
        .map_err(|e| e.to_string())?;
    // A new choice has not had its first start yet.
    let _ = fs::remove_file(dir.join("gpu.trying"));
    Ok(())
}

/// WebKitGTK's DMA-BUF renderer flickers or stays blank with some drivers.
pub const NO_DMABUF: (&str, &str) = ("WEBKIT_DISABLE_DMABUF_RENDERER", "1");

pub fn flicker_fix(dir: &Path) -> bool {
    dir.join("no-dmabuf").exists()
}

pub fn set_flicker_fix(dir: &Path, on: bool) -> Result<(), String> {
    let file = dir.join("no-dmabuf");
    let done = if on {
        fs::create_dir_all(dir).and_then(|_| fs::write(file, ""))
    } else if file.exists() {
        fs::remove_file(file)
    } else {
        Ok(())
    };
    done.map_err(|e| e.to_string())
}

/// Returns the variables to set before the webview starts. A marker stays on
/// disk until the game loads. If it is still there on the next start, that
/// card did not work and the choice goes back to automatic.
pub fn start(dir: &Path, sys: &Path) -> Vec<(&'static str, String)> {
    let id = choice(dir);
    if id == AUTO {
        return Vec::new();
    }
    let marker = dir.join("gpu.trying");
    if marker.exists() {
        reset(dir);
        return Vec::new();
    }
    let cards = list(sys);
    let Some(card) = cards.iter().find(|c| c.id == id) else {
        return Vec::new();
    };
    if fs::write(&marker, &id).is_err() {
        return Vec::new();
    }
    variables(card, &cards)
}

pub fn loaded(dir: &Path) {
    let _ = fs::remove_file(dir.join("gpu.trying"));
}

pub fn reset(dir: &Path) {
    let _ = fs::remove_file(dir.join("gpu"));
    loaded(dir);
}

#[cfg(test)]
mod tests {
    use super::*;

    fn card(sys: &Path, name: &str, vendor: &str, driver: &str, slot: &str) {
        let device = sys.join(name).join("device");
        fs::create_dir_all(&device).unwrap();
        fs::write(device.join("vendor"), format!("{vendor}\n")).unwrap();
        fs::write(
            device.join("uevent"),
            format!("DRIVER={driver}\nPCI_SLOT_NAME={slot}\n"),
        )
        .unwrap();
    }

    #[test]
    fn choose_apply_and_recover() {
        let root = std::env::temp_dir().join(format!("cod-gpu-{}", std::process::id()));
        let (sys, dir) = (root.join("sys"), root.join("config"));
        card(&sys, "card0", "0x8086", "i915", "0000:00:02.0");
        card(&sys, "card1", "0x10de", "nvidia", "0000:01:00.0");
        fs::create_dir_all(sys.join("card1-HDMI-A-1")).unwrap();
        let cards = list(&sys);
        assert_eq!(cards.len(), 2);
        assert_eq!(cards[1].name, "NVIDIA 01:00.0");

        assert_eq!(choice(&dir), AUTO);
        assert!(start(&dir, &sys).is_empty());
        assert!(save(&dir, "rm -rf", &cards).is_err());

        save(&dir, "0000:01:00.0", &cards).unwrap();
        let set = start(&dir, &sys);
        assert!(set.contains(&("__NV_PRIME_RENDER_OFFLOAD", "1".into())));
        loaded(&dir);
        assert!(!start(&dir, &sys).is_empty());
        // The game never loaded: the next start goes back to automatic.
        assert!(start(&dir, &sys).is_empty());
        assert_eq!(choice(&dir), AUTO);

        save(&dir, "0000:00:02.0", &cards).unwrap();
        let set = start(&dir, &sys);
        assert!(set.contains(&("DRI_PRIME", "pci-0000_00_02_0".into())));
        assert!(set.contains(&("__GLX_VENDOR_LIBRARY_NAME", "mesa".into())));
        assert!(!flicker_fix(&dir));
        set_flicker_fix(&dir, true).unwrap();
        assert!(flicker_fix(&dir));
        set_flicker_fix(&dir, false).unwrap();
        set_flicker_fix(&dir, false).unwrap();
        assert!(!flicker_fix(&dir));
        fs::remove_dir_all(root).unwrap();
    }
}
