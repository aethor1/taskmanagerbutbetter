//! The desktop registers its existing catalogs with the shared translation API
//! (`argus_view_logic::catalog`, which embeds them).
pub use argus_view_logic::catalog::register;

/// Sets the language of all text: Argus is English-only. The component
/// library keeps a catalog of its own for what it draws itself (accessibility
/// labels, the touch edit menu), told the same tag here.
pub fn set_english() {
    gpui_kit::component::set_locale(argus_core::i18n::Locale::EnUs.tag());
    gpui_kit::gpui::set_right_to_left_interface(false);
}
