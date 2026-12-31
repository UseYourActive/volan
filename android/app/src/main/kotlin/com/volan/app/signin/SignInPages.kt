package com.volan.app.signin

import androidx.activity.compose.BackHandler
import androidx.annotation.StringRes
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import com.volan.app.R
import com.volan.app.api.ApiProblem
import com.volan.app.api.sentence
import com.volan.app.shared.Loading
import com.volan.app.shared.MainButton
import com.volan.app.shared.PageFrame
import com.volan.app.shared.Problem
import com.volan.app.shared.SecondButton
import com.volan.app.shared.SmallButton
import com.volan.app.shared.fieldColours
import com.volan.app.theme.Sizes

/** The way into Volan: which server, signing in, and being signed in. */
@Composable
internal fun SignInPages(
    step: Step,
    signIn: SignIn,
) {
    when (step) {
        is Step.ChooseServer -> ServerPage(step, signIn::connect, signIn::keepServer)
        is Step.SignedOut -> WelcomePage(step, signIn::signIn, signIn::chooseServer)
        is Step.SignedIn -> SignedInPage(step, signIn::renew, signIn::signOut)
    }
}

@Composable
internal fun ServerPage(
    step: Step.ChooseServer,
    onConnect: (String) -> Unit,
    onBack: () -> Unit,
) {
    val proposed = step.address ?: stringResource(R.string.signin_server_proposed)
    var typed by rememberSaveable { mutableStateOf(proposed) }
    val field = remember { FocusRequester() }
    LaunchedEffect(step) { if (step.fault != null) field.requestFocus() }
    val connect = { if (!step.looking) onConnect(typed) }
    val back = onBack.takeIf { step.before != null }
    BackHandler(back != null, onBack)

    PageFrame(stringResource(R.string.signin_server_title), above = stringResource(R.string.app_name), onBack = back) {
        item { Text(stringResource(R.string.signin_server_help)) }
        item {
            OutlinedTextField(
                value = typed,
                // A long address needs several lines, and in such a field Enter is a letter. Here it sends
                onValueChange = {
                    typed = it.filterNot(Char::isISOControl)
                    if (typed != it) connect()
                },
                modifier = Modifier.fillMaxWidth().focusRequester(field),
                label = { Text(stringResource(R.string.signin_server_label)) },
                supportingText = {
                    val said = Modifier.semantics { if (step.fault != null) liveRegion = LiveRegionMode.Assertive }
                    Text(stringResource(step.fault?.sentence ?: R.string.signin_server_example), said)
                },
                isError = step.fault != null,
                shape = MaterialTheme.shapes.small,
                colors = fieldColours(),
                keyboardOptions = KeyboardOptions(autoCorrectEnabled = false, keyboardType = KeyboardType.Uri, imeAction = ImeAction.Done),
                keyboardActions = KeyboardActions(onDone = { connect() }),
            )
        }
        item { MainButton(stringResource(R.string.signin_server_connect), connect, enabled = !step.looking) }
        if (step.looking) item { Loading(stringResource(R.string.signin_server_looking)) }
        problem(step.problem, connect)
    }
}

@Composable
internal fun WelcomePage(
    step: Step.SignedOut,
    onSignIn: (another: Boolean) -> Unit,
    onOtherServer: () -> Unit,
) {
    val another = step.why == SignedOutWhy.CLOSED || step.why == SignedOutWhy.REFUSED
    PageFrame(stringResource(R.string.signin_title), above = stringResource(R.string.app_name)) {
        if (step.why == SignedOutWhy.READY) item { Text(stringResource(R.string.signin_invited)) }
        item { Text(stringResource(step.why.sentence), Modifier.semantics { liveRegion = LiveRegionMode.Polite }) }
        item {
            MainButton(
                stringResource(if (another) R.string.signin_another else R.string.signin_button),
                { onSignIn(another) },
                enabled = step.doing == null,
            )
        }
        doing(step.doing)
        problem(step.problem) { onSignIn(another) }
        item { Text(stringResource(R.string.signin_server, step.server), Modifier.padding(top = Sizes.Space1)) }
        item {
            SecondButton(stringResource(R.string.signin_other_server), onOtherServer, enabled = step.doing == null)
        }
    }
}

/** Small until the page with the cars takes its place. */
@Composable
internal fun SignedInPage(
    step: Step.SignedIn,
    onAgain: () -> Unit,
    onSignOut: () -> Unit,
) {
    PageFrame(stringResource(R.string.signedin_title), above = stringResource(R.string.app_name)) {
        if (step.name != null) item { Text(step.name) }
        problem(step.problem, onAgain)
        if (step.doing == Doing.SIGNING_IN) doing(step.doing)
        item { SmallButton(stringResource(R.string.signout_button), onSignOut, enabled = step.doing == null) }
        if (step.doing == Doing.SIGNING_OUT) doing(step.doing)
    }
}

private fun LazyListScope.doing(doing: Doing?) {
    if (doing != null) item { Loading(stringResource(doing.sentence)) }
}

private fun LazyListScope.problem(
    problem: ApiProblem?,
    onAgain: () -> Unit,
) {
    if (problem == null) return
    item { Problem(stringResource(problem.sentence), number = problem.number, onAgain = onAgain.takeIf { problem.againHelps }) }
}

@get:StringRes
private val AddressFault.sentence
    get() =
        when (this) {
            AddressFault.EMPTY -> R.string.signin_server_empty
            AddressFault.NO_ADDRESS -> R.string.signin_server_no_address
            AddressFault.NOT_SAFE -> R.string.signin_server_not_safe
            AddressFault.NO_VOLAN -> R.string.signin_server_no_volan
        }

@get:StringRes
private val SignedOutWhy.sentence
    get() =
        when (this) {
            SignedOutWhy.READY -> R.string.signin_ready
            SignedOutWhy.CLOSED -> R.string.signin_closed
            SignedOutWhy.REFUSED -> R.string.signin_refused
            SignedOutWhy.FAILED -> R.string.signin_failed
            SignedOutWhy.NO_BROWSER -> R.string.signin_no_browser
            SignedOutWhy.ENDED -> R.string.signin_ended
            SignedOutWhy.SIGNED_OUT -> R.string.signout_done
            SignedOutWhy.ONLY_HERE -> R.string.signout_only_here
        }

@get:StringRes
private val Doing.sentence
    get() =
        when (this) {
            Doing.OPENING -> R.string.signin_opening
            Doing.SIGNING_IN -> R.string.signin_running
            Doing.SIGNING_OUT -> R.string.signout_running
        }
