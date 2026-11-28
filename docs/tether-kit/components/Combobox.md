# Combobox

Find one in a long list by typing: a clinic, a town, a medicine (Base UI Combobox). The list narrows as the person types and says how to try again when nothing matches (`emptyText`). Use it past about fifteen options; a short list is a `Select`. Give options that share a name a second line ("Eye clinic · Kampala", "Eye clinic · Mbale").

With `multiple`, choices become chips inside the field, each with a remove button ("Remove English"); Backspace in an empty field removes the last. The field is one grid track (up to 40rem), so choosing never changes its width. Put it in a `Field`: the input is a combobox named by the Field's label. Keyboard: type, Up and Down, Enter, Escape. "Clear" and "Show all" are named buttons.
