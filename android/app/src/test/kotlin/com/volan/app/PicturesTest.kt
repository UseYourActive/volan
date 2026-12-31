package com.volan.app

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import com.volan.app.shared.Confirm
import com.volan.app.shared.Empty
import com.volan.app.shared.Loading
import com.volan.app.shared.PageFrame
import com.volan.app.shared.Problem
import com.volan.app.shared.money
import com.volan.app.shared.untilTheEnd
import com.volan.app.signin.AddressFault
import com.volan.app.signin.Doing
import com.volan.app.signin.ServerPage
import com.volan.app.signin.SignedInPage
import com.volan.app.signin.SignedOutWhy
import com.volan.app.signin.Step
import com.volan.app.signin.WelcomePage
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import java.time.LocalDate

/** A picture of every part and page in every look. A person looks at them; the test itself only fails when a text is cut off. */
@RunWith(ParameterizedRobolectricTestRunner::class)
class PicturesTest(
    look: Look,
) {
    @get:Rule
    val picture = Pictures(look)

    @Test
    fun loading() = picture.ofPart("part-loading") { Loading(picture.say("Loading your cars", "Колите се зареждат")) }

    @Test
    fun empty() =
        picture.ofPart("part-empty") {
            Empty(
                picture.say("There is no car in your list. Add one.", "Няма коли в списъка ви. Добавете кола."),
                action = picture.say("Add a car", "Добави кола"),
            )
        }

    @Test
    fun problem() =
        picture.ofPart("part-problem") {
            Problem(
                picture.say(
                    "The server does not answer. Check your connection and try again.",
                    "Сървърът не отговаря. Проверете връзката си и опитайте отново.",
                ),
                number = "0f8fad5b-d9cb-469f-a165-70867728950e",
                onAgain = {},
            )
        }

    @Test
    fun confirm() =
        picture.ofPart("part-confirm") {
            Text(picture.say("The page behind the question", "Страницата зад въпроса"))
            Confirm(
                title = picture.say("Archive this car?", "Да бъде ли архивирана колата?"),
                text =
                    picture.say(
                        "It leaves your list and can no longer be changed. You can bring it back at any time.",
                        "Тя ще излезе от списъка ви и няма да може да се променя. Можете да я върнете по всяко време.",
                    ),
                yes = picture.say("Archive the car", "Архивирай колата"),
                no = picture.say("Keep it in the list", "Остави я в списъка"),
                onYes = {},
                onNo = {},
            )
        }

    @Test
    fun frame() =
        picture.ofPage("part-frame") {
            val words = RuntimeEnvironment.getApplication()
            PageFrame(picture.say("Things that end soon", "Какво изтича скоро"), onBack = {}) {
                for (days in listOf(12L, 0L, -3L)) item { Text(words.untilTheEnd(TODAY.plusDays(days), TODAY)) }
                item { Text(words.money(1_234_567)) }
            }
        }

    /** The names of a paper, a price, and the one large number that no page has yet. */
    @Test
    fun letters() =
        picture.ofPart("part-letters") {
            val words = RuntimeEnvironment.getApplication()
            Column {
                Text(picture.say("12 days", "12 дни"), style = MaterialTheme.typography.displayLarge)
                Text(picture.say("Insurance", "Гражданска отговорност"), style = MaterialTheme.typography.headlineMedium)
                Text(picture.say("Insurance", "Гражданска отговорност"))
                Text(words.money(1_234_567), style = MaterialTheme.typography.bodySmall)
                Text("1111 €")
                Text("8888 €")
            }
        }

    @Test
    fun server() = picture.ofPage("page-server") { Server(Step.ChooseServer("")) }

    @Test
    fun serverLooking() = picture.ofPage("page-server-looking") { Server(Step.ChooseServer(SERVER, looking = true)) }

    @Test
    fun serverWrong() =
        picture.ofPage("page-server-wrong") {
            Server(Step.ChooseServer(SERVER.replace("https", "http"), Step.SignedOut(SERVER), fault = AddressFault.NOT_SAFE))
        }

    @Test
    fun serverNoConnection() =
        picture.ofPage("page-server-no-connection") {
            Server(Step.ChooseServer("https://volan.example.com", problem = noConnection))
        }

    @Test
    fun welcome() = picture.ofPage("page-welcome") { Welcome(Step.SignedOut(SERVER)) }

    @Test
    fun welcomeOpening() = picture.ofPage("page-welcome-opening") { Welcome(Step.SignedOut(SERVER, doing = Doing.OPENING)) }

    @Test
    fun welcomeClosed() = picture.ofPage("page-welcome-closed") { Welcome(Step.SignedOut(SERVER, SignedOutWhy.CLOSED)) }

    @Test
    fun welcomeRefused() = picture.ofPage("page-welcome-refused") { Welcome(Step.SignedOut(SERVER, SignedOutWhy.REFUSED)) }

    @Test
    fun welcomeOnlyHere() = picture.ofPage("page-welcome-only-here") { Welcome(Step.SignedOut(SERVER, SignedOutWhy.ONLY_HERE)) }

    @Test
    fun signedIn() = picture.ofPage("page-signed-in") { SignedIn(Step.SignedIn(PERSON)) }

    @Test
    fun signedInNoConnection() = picture.ofPage("page-signed-in-no-connection") { SignedIn(Step.SignedIn(problem = noConnection)) }

    @Test
    fun signedInSigningOut() = picture.ofPage("page-signed-in-signing-out") { SignedIn(Step.SignedIn(PERSON, Doing.SIGNING_OUT)) }

    @Composable
    private fun Server(step: Step.ChooseServer) = ServerPage(step, {}, {})

    @Composable
    private fun Welcome(step: Step.SignedOut) = WelcomePage(step, {}, {})

    @Composable
    private fun SignedIn(step: Step.SignedIn) = SignedInPage(step, {}, {})

    companion object {
        private const val SERVER = "https://volan.the-longest-name-of-a-family.example.com"
        private const val PERSON = "Anna-Magdalena Schmidt-Oberhausen von der Langen Straße"
        private val noConnection = ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)
        private val TODAY = LocalDate.of(2027, 2, 27)

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun looks() = Look.entries
    }
}
