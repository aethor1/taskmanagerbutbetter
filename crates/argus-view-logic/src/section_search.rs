//! Pure search matching for sectioned settings pages (Settings and Components).
//!
//! Queries split on whitespace into case-insensitive terms that must all match
//! somewhere across the section title and a card's searchable terms. A token
//! also matches across whitespace inside a single term so space-omitted
//! input (such as "CPUtemperature" or "AIaccess") finds spaced labels.

/// Splits a raw search query into normalized lowercase tokens.
pub fn parse_query(query: &str) -> Vec<String> {
    query
        .split_whitespace()
        .map(crate::search_fold::fold)
        .filter(|token| !token.is_empty())
        .collect()
}

/// Normalizes one searchable string into `(folded, compact_without_whitespace)`.
fn normalize_text(text: &str) -> (String, Option<String>) {
    let lower = crate::search_fold::fold(text);
    if lower.chars().any(char::is_whitespace) {
        let compact: String = lower.chars().filter(|ch| !ch.is_whitespace()).collect();
        (lower, Some(compact))
    } else {
        (lower, None)
    }
}

fn normalized_contains((lower, compact): &(String, Option<String>), token: &str) -> bool {
    lower.contains(token)
        || compact
            .as_deref()
            .is_some_and(|compact| compact.contains(token))
}

/// Returns whether a card in `section_name` with `card_terms` matches all
/// normalized `tokens`.
pub fn card_matches(tokens: &[String], section_name: &str, card_terms: &[String]) -> bool {
    if tokens.is_empty() {
        return true;
    }
    let section = normalize_text(section_name);
    let terms: Vec<_> = card_terms.iter().map(|t| normalize_text(t)).collect();
    tokens.iter().all(|token| {
        normalized_contains(&section, token)
            || terms.iter().any(|term| normalized_contains(term, token))
    })
}

#[cfg(test)]
mod tests {
    use super::{card_matches, parse_query};

    fn terms(items: &[&str]) -> Vec<String> {
        items.iter().map(|s| (*s).to_owned()).collect()
    }

    #[test]
    fn empty_and_whitespace_queries_match_everything() {
        assert!(parse_query("").is_empty());
        assert!(parse_query("   \t\n  ").is_empty());
        assert!(card_matches(
            &parse_query("   "),
            "Appearance",
            &terms(&["Theme"])
        ));
    }

    #[test]
    fn matches_title_description_and_case_insensitively() {
        let card = terms(&[
            "Hardware acceleration",
            "Draws the interface with the GPU; off, it renders in software.",
        ]);
        assert!(card_matches(&parse_query("gpu"), "Animations", &card));
        assert!(card_matches(&parse_query("GPU"), "Animations", &card));
        assert!(card_matches(&parse_query("Software"), "Animations", &card));
        assert!(!card_matches(&parse_query("shortcut"), "Animations", &card));
    }

    #[test]
    fn multi_token_query_can_span_section_and_card() {
        let desktop_opacity = terms(&["Opacity"]);
        let taskbar_opacity = terms(&["Opacity", "Sets the taskbar monitor's background opacity."]);
        let tokens = parse_query("desktop opac");
        assert!(card_matches(&tokens, "Desktop monitor", &desktop_opacity));
        assert!(!card_matches(&tokens, "Taskbar monitor", &taskbar_opacity));

        let both = parse_query("opac");
        assert!(card_matches(&both, "Desktop monitor", &desktop_opacity));
        assert!(card_matches(&both, "Taskbar monitor", &taskbar_opacity));
    }

    #[test]
    fn matches_spaced_mixed_script_labels_without_spaces() {
        assert!(card_matches(
            &parse_query("AIaccess"),
            "AI access",
            &terms(&["Allow AI clients access"])
        ));
        assert!(card_matches(
            &parse_query("cputemperature"),
            "Thresholds",
            &terms(&["CPU temperature", "GPU temperature"])
        ));
    }

    #[test]
    fn section_title_alone_matches_all_cards_in_section() {
        let card = terms(&[
            "Default page",
            "The page that opens when Argus first shows its window.",
        ]);
        assert!(card_matches(
            &parse_query("startup tray"),
            "Startup and tray",
            &card
        ));
        assert!(!card_matches(
            &parse_query("update"),
            "Startup and tray",
            &card
        ));
    }

    #[test]
    fn turkish_dotted_capital_i_matches_a_plain_i() {
        let card = terms(&["Ayrıcalıklı hizmet", "İşlem önceliklerini değiştirir."]);
        assert!(card_matches(&parse_query("izin"), "İzinler", &card));
        assert!(card_matches(&parse_query("işlem"), "İzinler", &card));
        assert!(card_matches(&parse_query("AYRICALIKLI"), "İzinler", &card));
    }
}
