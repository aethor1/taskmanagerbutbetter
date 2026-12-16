//! The desktop registers its catalogs (English only) with the shared
//! translation API.
pub fn register() {
    use argus_core::i18n::{Locale, register_embedded_catalog};
    macro_rules! catalogs { ($locale:literal,$($name:literal),*) => { &[$(($name,include_str!(concat!("../../../locales/",$locale,"/",$name,".json")))),*] }; }
    macro_rules! register {
        ($locale:ident, $tag:literal) => {
            register_embedded_catalog(
                Locale::$locale,
                catalogs!(
                    $tag,
                    "actions",
                    "common",
                    "components",
                    "connections",
                    "details",
                    "fileLock",
                    "format",
                    "history",
                    "onboarding",
                    "performance",
                    "processes",
                    "services",
                    "settings",
                    "shell",
                    "startup",
                    "tasks",
                    "updates"
                ),
            );
        };
    }
    register!(EnUs, "en-US");
}

#[cfg(test)]
mod tests {
    use argus_core::i18n::{Locale, text_in};
    use std::path::Path;

    #[test]
    fn explicit_language_lookups_use_the_registered_desktop_resources() {
        super::register();
        let locales = Path::new(env!("CARGO_MANIFEST_DIR")).join("../../locales");
        for locale in Locale::ALL {
            let bytes = std::fs::read(locales.join(locale.tag()).join("common.json")).unwrap();
            let common: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
            assert_eq!(
                text_in(locale, "common.cancel"),
                common["cancel"].as_str().unwrap()
            );
        }
    }
}
