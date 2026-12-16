//! User-facing text of the native layers (tray, errors, service messages),
//! looked up by key in `locales/en-US/native.json`, the same catalog the UI's
//! are kept beside (checked by `scripts/i18n.mjs`).
//!
//! Argus ships only English (en-US): every process uses it, whatever the
//! Windows display language.

use std::collections::HashMap;
use std::fmt::Display;
use std::sync::OnceLock;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum Locale {
    #[serde(rename = "en-US")]
    EnUs,
}

impl Locale {
    /// The only catalog, and so the source of every text.
    pub const SOURCE: Locale = Locale::EnUs;
    pub const ALL: [Locale; 1] = [Self::EnUs];

    pub fn tag(self) -> &'static str {
        match self {
            Locale::EnUs => "en-US",
        }
    }

    fn catalog(self) -> &'static HashMap<String, String> {
        static CATALOG: OnceLock<HashMap<String, String>> = OnceLock::new();
        CATALOG.get_or_init(|| {
            let json = include_str!("../../../locales/en-US/native.json");
            let mut map = HashMap::new();
            // The catalog is checked by scripts/i18n.mjs; a broken one only
            // leaves keys showing.
            if let Ok(value) = serde_json::from_str(json) {
                flatten("", value, &mut map);
            }
            map
        })
    }
}

/// Nested objects become dotted keys: `{"tray": {"quit": "…"}}` is `tray.quit`.
fn flatten(prefix: &str, value: serde_json::Value, out: &mut HashMap<String, String>) {
    match value {
        serde_json::Value::Object(map) => {
            for (key, value) in map {
                let key = if prefix.is_empty() {
                    key
                } else {
                    format!("{prefix}.{key}")
                };
                flatten(&key, value, out);
            }
        }
        serde_json::Value::String(text) => {
            out.insert(prefix.to_string(), text);
        }
        _ => {}
    }
}

type Entries = HashMap<String, String>;
type EmbeddedSections = &'static [(&'static str, &'static str)];

enum ApplicationCatalog {
    Loaded(Entries),
    Embedded {
        sections: EmbeddedSections,
        entries: OnceLock<Entries>,
    },
}

impl ApplicationCatalog {
    fn entries(&self) -> &Entries {
        match self {
            Self::Loaded(entries) => entries,
            Self::Embedded { sections, entries } => {
                entries.get_or_init(|| parse_sections(sections))
            }
        }
    }
}

fn parse_sections(sections: &[(&str, &str)]) -> Entries {
    let mut entries = HashMap::new();
    for (namespace, json) in sections {
        if let Ok(value) = serde_json::from_str(json) {
            flatten(namespace, value, &mut entries);
        }
    }
    entries
}

static APPLICATION_CATALOGS: [OnceLock<ApplicationCatalog>; Locale::ALL.len()] =
    [const { OnceLock::new() }; Locale::ALL.len()];

/// Registers additional application catalogs without coupling collectors or
/// service executables to a particular user interface.
pub fn register_catalog(locale: Locale, sections: &[(&str, &str)]) {
    APPLICATION_CATALOGS[locale as usize]
        .get_or_init(|| ApplicationCatalog::Loaded(parse_sections(sections)));
}

/// Registers static resources without parsing languages the application never looks up.
pub fn register_embedded_catalog(locale: Locale, sections: EmbeddedSections) {
    APPLICATION_CATALOGS[locale as usize].get_or_init(|| ApplicationCatalog::Embedded {
        sections,
        entries: OnceLock::new(),
    });
}

/// The language of all text: always English.
pub fn locale() -> Locale {
    Locale::EnUs
}

/// The text for `key` in the current locale; use [`tr!`](crate::tr).
pub fn text(key: &str) -> String {
    lookup(locale(), key).to_string()
}

/// The text for `key` in a given locale, for text that must not depend on the
/// current one (a file several people may read).
pub fn text_in(locale: Locale, key: &str) -> String {
    lookup(locale, key).to_string()
}

/// The text for `key` with each `{name}` replaced; use [`tr!`](crate::tr).
pub fn format(key: &str, args: &[(&str, &dyn Display)]) -> String {
    format_in(locale(), key, args)
}

/// Formats without changing the process-wide language (also used by tests).
pub fn format_in(locale: Locale, key: &str, args: &[(&str, &dyn Display)]) -> String {
    let count = args
        .iter()
        .find(|(name, _)| *name == "count")
        .map(|(_, value)| value.to_string());
    format_args(locale, key, args, count.as_deref())
}

/// Selects a plural from the raw number while `args` may display a regional count.
pub fn format_count(key: &str, count: impl Display, args: &[(&str, &dyn Display)]) -> String {
    format_args(locale(), key, args, Some(&count.to_string()))
}

fn format_args(
    locale: Locale,
    key: &str,
    args: &[(&str, &dyn Display)],
    count: Option<&str>,
) -> String {
    if let Some(count) = count {
        for form in [plural(count), "other"] {
            if let Some(template) = entry(locale, &format!("{key}.{form}")) {
                return render(template, args);
            }
        }
    }
    if let Some(template) = entry(locale, key) {
        return render(template, args);
    }
    key.to_owned()
}

/// The English (CLDR) cardinal category of a count passed as a raw number,
/// before display formatting: "1" is singular, "1.0" is not.
fn plural(count: &str) -> &'static str {
    match count.trim_start_matches(['-', '+']) {
        "1" => "one",
        _ => "other",
    }
}

fn render(template: &str, args: &[(&str, &dyn Display)]) -> String {
    let mut out = String::with_capacity(template.len() + 16);
    let mut rest = template;
    while let Some(start) = rest.find('{') {
        out.push_str(&rest[..start]);
        let tail = &rest[start + 1..];
        let value = tail
            .find('}')
            .and_then(|end| Some((args.iter().find(|(n, _)| *n == &tail[..end])?, end)));
        match value {
            Some(((_, value), end)) => {
                out.push_str(&value.to_string());
                rest = &tail[end + 1..];
            }
            None => {
                out.push('{');
                rest = tail;
            }
        }
    }
    out.push_str(rest);
    out
}

fn entry(locale: Locale, key: &str) -> Option<&'static str> {
    locale
        .catalog()
        .get(key)
        .or_else(|| {
            APPLICATION_CATALOGS[locale as usize]
                .get()
                .and_then(|catalog| catalog.entries().get(key))
        })
        .map(String::as_str)
}

/// Every text in `locale`'s catalogs with its key: the core's and those the
/// application registered, a message with plural forms as one entry per form
/// (`key.one`, `key.other`). Templates keep their `{placeholders}`. For tests
/// that tell the interface's own text from data.
pub fn texts(locale: Locale) -> impl Iterator<Item = (&'static str, &'static str)> {
    let application = APPLICATION_CATALOGS[locale as usize]
        .get()
        .into_iter()
        .flat_map(|catalog| catalog.entries().iter());
    locale
        .catalog()
        .iter()
        .chain(application)
        .map(|(key, text)| (key.as_str(), text.as_str()))
}

fn lookup(locale: Locale, key: &str) -> &str {
    entry(locale, key)
        .or_else(|| entry(locale, &format!("{key}.other")))
        .unwrap_or(key)
}

/// Looks up user-facing text: `tr!("tray.quit")`, or with placeholders,
/// `tr!("tray.tooltip", cpu = c, memory = m)` for `"CPU {cpu}%  Memory {memory}%"`.
/// scripts/i18n.mjs checks that every key used this way exists.
#[macro_export]
macro_rules! tr {
    ($key:literal) => {
        $crate::i18n::text($key)
    };
    ($key:literal, $($name:ident = $value:expr),+ $(,)?) => {
        $crate::i18n::format(
            $key,
            &[$((stringify!($name), &$value as &dyn ::std::fmt::Display)),+],
        )
    };
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalogs_parse_and_share_keys() {
        fn keys(catalog: &HashMap<String, String>) -> std::collections::BTreeSet<&str> {
            catalog
                .keys()
                .map(|key| {
                    key.rsplit_once('.')
                        .filter(|(_, form)| {
                            matches!(*form, "zero" | "one" | "two" | "few" | "many" | "other")
                        })
                        .map_or(key.as_str(), |(root, _)| root)
                })
                .collect()
        }
        let source = Locale::SOURCE.catalog();
        assert!(!source.is_empty());
        for locale in Locale::ALL {
            let catalog = locale.catalog();
            assert_eq!(keys(catalog), keys(source), "{}", locale.tag());
        }
    }

    #[test]
    fn english_cardinals() {
        for (count, form) in [
            ("0", "other"),
            ("1", "one"),
            ("-1", "one"),
            ("1.0", "other"),
            ("1.5", "other"),
            ("2", "other"),
            ("21", "other"),
        ] {
            assert_eq!(plural(count), form, "{count}");
        }
    }

    #[test]
    fn renders_placeholders() {
        let args: [(&str, &dyn Display); 2] = [("a", &1), ("b", &"x")];
        assert_eq!(render("{a} and {b}, {a}", &args), "1 and x, 1");
        assert_eq!(render("{c} {a", &args), "{c} {a");
        assert_eq!(lookup(Locale::EnUs, "no.such.key"), "no.such.key");
    }

    #[test]
    fn grouped_counts_keep_the_raw_plural_category() {
        let args: [(&str, &dyn Display); 1] = [("count", &"1,021")];
        let template = entry(Locale::EnUs, "installer.moreProcesses.other").unwrap();
        assert_eq!(
            format_args(Locale::EnUs, "installer.moreProcesses", &args, Some("1021")),
            render(template, &args)
        );
    }
}
