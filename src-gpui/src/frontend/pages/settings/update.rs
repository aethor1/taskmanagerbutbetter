//! Version: the version and kind of this build, which the About page and the
//! tray show as well, and whether a new version shows what it changed.
use super::super::section_rail::SectionCard;
use super::*;
use crate::frontend::widgets::Tone;

impl Desktop {
    pub(super) fn update_cards(
        &mut self,
        cards: &mut Vec<SectionCard>,
        window: &mut Window,
        cx: &mut Context<Self>,
    ) {
        let current = tr!(
            "settings.update.current",
            version = self.shown_version(),
            build = self.build_label()
        );
        cards.push(SectionCard::new(
            self.setting(
                "version",
                self.glyph("InfoIcon"),
                current.clone(),
                None,
                None,
                vec![],
            ),
            [current],
        ));
        if self.held.settings.unread {
            return;
        }
        let view = self
            .btn(
                "whats-new-view",
                label("settings.update.whatsNew.view"),
                None,
                Tone::Plain,
            )
            .on_click(cx.listener(|this, _, window, cx| {
                this.open_dialog("whatsnew", json!({}), window, cx)
            }))
            .into_any_element();
        let whats_new = self.setting_toggle(
            "whatsNew",
            "settings.update.whatsNew.title",
            self.held.settings.whats_new,
            |enabled| crate::app_command::AppCommand::SetWhatsNew { enabled },
            window,
            cx,
        );
        cards.push(self.setting_text(
            "whatsNew",
            "NotesIcon",
            "settings.update.whatsNew.title",
            "settings.update.whatsNew.desc",
            vec![view, whats_new],
        ));
    }

    /// The version shown for this build: a test build's names its commit
    /// (`0.3.4+583.g4c638d7`); comparisons use `info.version`.
    pub(in crate::frontend) fn shown_version(&self) -> &str {
        &self.held.info.build
    }

    pub(in crate::frontend) fn build_label(&self) -> String {
        label(self.held.info.build_kind.label_key())
    }
}
