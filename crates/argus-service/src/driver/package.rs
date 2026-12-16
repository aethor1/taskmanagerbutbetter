//! The PawnIO version this build was checked against. Argus never downloads
//! or runs a PawnIO setup: the user installs PawnIO themselves, and the
//! preparation only checks and starts what is installed.

use std::sync::OnceLock;

use serde::Deserialize;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Manifest {
    version: String,
}

fn manifest() -> &'static Manifest {
    static VALUE: OnceLock<Manifest> = OnceLock::new();
    VALUE.get_or_init(|| {
        serde_json::from_str(include_str!("../../vendor/pawnio/installer.json"))
            .expect("embedded PawnIO version")
    })
}

/// The newest PawnIO version Argus knows; a newer registration belongs to
/// other software (`plan::check_registration`).
pub(super) fn version() -> &'static str {
    &manifest().version
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_pinned_version_parses() {
        assert!(super::super::plan::parse_version(super::version()).is_some());
    }
}
