//! Typing a letter on a list selects the next row whose name begins with it,
//! going round, as the Windows Services console does (issue #250).

/// The letter or digit `name` begins with, upper case.
pub fn initial(name: &str) -> Option<char> {
    let first = name.trim_start().chars().next()?;
    first
        .is_ascii_alphanumeric()
        .then(|| first.to_ascii_uppercase())
}

/// The place of the first of `initials` (each row's, `initial`) after
/// `selected` that is `typed`, going round to the top; from the top without
/// a selection. The selected row itself comes last: typing its letter again
/// where it is the only one keeps it.
pub fn next_match(
    initials: &[Option<char>],
    selected: Option<usize>,
    typed: char,
) -> Option<usize> {
    let typed = typed.to_ascii_uppercase();
    let count = initials.len();
    let start = selected.map_or(0, |index| index + 1);
    (0..count)
        .map(|step| (start + step) % count)
        .find(|&index| initials[index] == Some(typed))
}

#[cfg(test)]
mod tests {
    use super::{initial, next_match};

    #[test]
    fn names_begin_with_their_letter_or_digit() {
        assert_eq!(initial("Network Setup Service"), Some('N'));
        assert_eq!(initial("  wuauserv"), Some('W'));
        assert_eq!(initial("3D Vision"), Some('3'));
        assert_eq!(initial(".NET Runtime"), None);
        assert_eq!(initial(""), None);
    }

    #[test]
    fn a_letter_steps_through_its_rows_and_goes_round() {
        let rows = [Some('A'), Some('N'), Some('B'), Some('N'), None, Some('N')];
        assert_eq!(next_match(&rows, None, 'n'), Some(1));
        assert_eq!(next_match(&rows, Some(1), 'n'), Some(3));
        assert_eq!(next_match(&rows, Some(3), 'N'), Some(5));
        assert_eq!(next_match(&rows, Some(5), 'n'), Some(1));
        // From elsewhere, the next one after it.
        assert_eq!(next_match(&rows, Some(2), 'n'), Some(3));
        // The only one stays; none at all, nothing.
        assert_eq!(next_match(&rows, Some(0), 'a'), Some(0));
        assert_eq!(next_match(&rows, Some(0), 'z'), None);
        assert_eq!(next_match(&[], None, 'a'), None);
    }
}
