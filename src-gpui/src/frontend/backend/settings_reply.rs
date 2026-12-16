//! A settings answer as it lands on the interface thread.

use crate::settings::{Settings, SettingsView};

/// The settings `view` with the theme as it is `now`. Only the interface
/// thread changes it (`set_theme`: at once, in memory), so it is never newer
/// in an answer than in the settings themselves; an answer read off that
/// thread before such a change but landing after it would otherwise show the
/// earlier choice on the settings page until the next answer.
pub(super) fn with_appearance_of(mut view: SettingsView, now: &Settings) -> SettingsView {
    view.settings.theme = now.theme;
    view
}

#[cfg(test)]
mod tests {
    use super::with_appearance_of;
    use crate::settings::{Settings, SettingsView, Theme};

    /// An answer read before the theme changed lands after it: it keeps its
    /// own settings, and the theme chosen since.
    #[test]
    fn an_older_answer_keeps_the_theme_chosen_since() {
        let mut read = SettingsView::default();
        read.settings.theme = Theme::Light;
        read.settings.close_to_tray = true;
        read.autostart = true;
        let now = Settings {
            theme: Theme::Dark,
            close_to_tray: false,
            ..Settings::default()
        };
        let shown = with_appearance_of(read, &now);
        assert_eq!(shown.settings.theme, Theme::Dark);
        // What the answer itself told stands.
        assert!(shown.settings.close_to_tray);
        assert!(shown.autostart);
    }
}
