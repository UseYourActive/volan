package com.volan.app.shared

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.PressInteraction
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.collapse
import androidx.compose.ui.semantics.error
import androidx.compose.ui.semantics.expand
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import com.volan.app.R
import com.volan.app.theme.Sizes

/** So many entries of an open list are visible at once; the rest scrolls. */
private const val VISIBLE_ENTRIES = 5

/** A field in which somebody writes has the colour of text. Material would give it the accent, and make one that is off too pale. */
@Composable
fun fieldColours() =
    OutlinedTextFieldDefaults.colors(
        cursorColor = MaterialTheme.colorScheme.onSurface,
        focusedBorderColor = MaterialTheme.colorScheme.onSurface,
        focusedLabelColor = MaterialTheme.colorScheme.onSurface,
        disabledLabelColor = MaterialTheme.colorScheme.onSurfaceVariant,
        disabledSupportingTextColor = MaterialTheme.colorScheme.onSurfaceVariant,
        disabledBorderColor = MaterialTheme.colorScheme.outlineVariant,
    )

/** The name of a field that may stay empty. */
@Composable
fun optional(name: String) = stringResource(R.string.form_optional, name)

/**
 * What is the same for every field of a form.
 *
 * @param name always visible; of a field that may stay empty it is [optional]
 * @param help an example, or what the field waits for
 * @param wrong what to write instead; it takes the place of [help]
 * @param focus where the page goes when this is the first wrong field
 */
class FieldLook(
    val name: String,
    val help: String? = null,
    val wrong: String? = null,
    val focus: FocusRequester = FocusRequester(),
)

/**
 * A field to write in. A long text gets a second line; Enter does not write one but sends. A pasted line break is only left out.
 *
 * @param onEnter Enter and "Done" of the keyboard
 */
@Composable
fun TextField(
    look: FieldLook,
    value: String,
    onType: (String) -> Unit,
    onEnter: () -> Unit,
    keyboard: KeyboardOptions = KeyboardOptions.Default,
) = Field(look, value, onType, Modifier.focusRequester(look.focus), keyboard, onEnter)

/**
 * A list that is too long to look through: typing searches it, and only an entry of it is chosen.
 *
 * @param entries null while there is no list
 * @param chosen the key of the chosen entry
 * @param enabled false while it waits for another field; its name and help can still be read
 * @param onLeave the person goes to another field
 * @param onAgain only when the list could not be loaded
 */
@Composable
fun ListField(
    look: FieldLook,
    value: String,
    entries: List<Entry>?,
    chosen: String?,
    onType: (String) -> Unit,
    onChoose: (Entry) -> Unit,
    onEnter: () -> Unit,
    onLeave: () -> Unit = {},
    enabled: Boolean = true,
    onAgain: (() -> Unit)? = null,
) {
    // Once something is chosen, the whole list is there again for another choice
    val found = remember(entries, value, chosen) { entries?.let { if (chosen == null) it.search(value) else it } }
    WithList(look, value, onType, found, chosen, onChoose, onEnter, onLeave, enabled)
    if (onAgain != null) SmallButton(stringResource(R.string.problem_again), onAgain)
}

/** A short list: everything is there at once, and nothing is typed. */
@Composable
fun ChoiceField(
    look: FieldLook,
    entries: List<Entry>,
    chosen: String,
    onChoose: (Entry) -> Unit,
) = WithList(look, entries.find { it.key == chosen }?.name.orEmpty(), null, entries, chosen, onChoose, {}, {}, true)

/** What is seldom needed. [content] stands below the row while it is open. */
@Composable
fun More(
    open: Boolean,
    onTurn: (open: Boolean) -> Unit,
    content: @Composable () -> Unit,
) {
    Row(
        Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button) { onTurn(!open) }
            .semantics {
                if (open) collapse { true.also { onTurn(false) } } else expand { true.also { onTurn(true) } }
            }.heightIn(min = Sizes.Touch),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(stringResource(R.string.form_more), Modifier.weight(1f), style = MaterialTheme.typography.titleMedium)
        Arrow(open)
    }
    if (open) content()
}

@Composable
private fun WithList(
    look: FieldLook,
    value: String,
    onType: ((String) -> Unit)?,
    entries: List<Entry>?,
    chosen: String?,
    onChoose: (Entry) -> Unit,
    onEnter: () -> Unit,
    onLeave: () -> Unit,
    enabled: Boolean,
) {
    var inside by remember { mutableStateOf(false) }
    var open by remember { mutableStateOf(false) }
    val touched = remember { MutableInteractionSource() }
    val focus = LocalFocusManager.current
    LaunchedEffect(touched) { touched.interactions.collect { if (it is PressInteraction.Release) open = true } }
    val shown = open && inside && enabled && entries != null
    // The entries belong to it: who goes to them with the keyboard has not left the field
    Column(
        Modifier.onFocusChanged {
            if (inside != it.hasFocus) {
                inside = it.hasFocus
                open = it.hasFocus
                if (!it.hasFocus) onLeave()
            }
        },
    ) {
        Field(
            look,
            value,
            { text ->
                open = true
                onType?.invoke(text)
            },
            Modifier
                .focusRequester(look.focus)
                .semantics { if (onType == null) role = Role.DropdownList },
            KeyboardOptions(autoCorrectEnabled = false),
            onEnter,
            enabled,
            readOnly = onType == null,
            touched,
        ) { if (enabled) Arrow(shown) }
        if (shown) {
            OpenList(entries.orEmpty(), chosen) {
                onChoose(it)
                open = false
                focus.clearFocus()
            }
        }
    }
}

@Composable
private fun OpenList(
    entries: List<Entry>,
    chosen: String?,
    onChoose: (Entry) -> Unit,
) {
    if (entries.isEmpty()) {
        Text(
            stringResource(R.string.list_nothing),
            Modifier.padding(Sizes.Space2).semantics { liveRegion = LiveRegionMode.Polite },
        )
        return
    }
    LazyColumn(
        Modifier
            .fillMaxWidth()
            .heightIn(max = Sizes.Touch * VISIBLE_ENTRIES)
            .background(MaterialTheme.colorScheme.surfaceContainer)
            .border(Sizes.Line, MaterialTheme.colorScheme.outlineVariant),
    ) {
        items(entries, key = { it.key }) { entry ->
            val isChosen = entry.key == chosen
            ListRow(Modifier.clickable { onChoose(entry) }.semantics { selected = isChosen }.padding(horizontal = Sizes.Space2)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(entry.name, Modifier.weight(1f))
                    if (isChosen) Icon(painterResource(R.drawable.ic_check), contentDescription = null)
                }
            }
        }
    }
}

/** It only shows what the field itself says. */
@Composable
private fun Arrow(open: Boolean) = Icon(painterResource(if (open) R.drawable.ic_close else R.drawable.ic_open), contentDescription = null)

@Composable
private fun Field(
    look: FieldLook,
    value: String,
    onType: (String) -> Unit,
    modifier: Modifier,
    keyboard: KeyboardOptions,
    onEnter: () -> Unit,
    enabled: Boolean = true,
    readOnly: Boolean = false,
    touched: MutableInteractionSource? = null,
    sign: @Composable (() -> Unit)? = null,
) {
    val below = look.wrong ?: look.help
    // Two changes can come before the field is drawn again, so the second one is not compared with what is drawn
    var last by remember(value) { mutableStateOf(value) }
    OutlinedTextField(
        value = value,
        // A field with one line would hide the rest of a long text, and in one with several lines Enter is a letter. Here it sends
        onValueChange = { text ->
            val typed = text.filterNot(Char::isISOControl)
            if (typed != last) {
                last = typed
                onType(typed)
            } else if (typed != text) {
                onEnter()
            }
        },
        modifier = modifier.fillMaxWidth().semantics { if (look.wrong != null) error(look.wrong) },
        enabled = enabled,
        readOnly = readOnly,
        label = { Text(look.name) },
        supportingText =
            below?.let { text ->
                { Text(text, Modifier.semantics { if (look.wrong != null) liveRegion = LiveRegionMode.Assertive }) }
            },
        isError = look.wrong != null,
        trailingIcon = sign?.let { { Box { it() } } },
        shape = MaterialTheme.shapes.small,
        colors = fieldColours(),
        keyboardOptions = keyboard,
        keyboardActions = KeyboardActions(onDone = { onEnter() }),
        interactionSource = touched,
    )
}
