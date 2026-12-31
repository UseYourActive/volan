package com.volan.app

import androidx.compose.material3.Text
import com.volan.app.shared.Confirm
import com.volan.app.shared.Empty
import com.volan.app.shared.Loading
import com.volan.app.shared.PageFrame
import com.volan.app.shared.Problem
import com.volan.app.shared.money
import com.volan.app.shared.untilTheEnd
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

    @Test
    fun start() = picture.ofPage("page-start") { StartPage() }

    companion object {
        private val TODAY = LocalDate.of(2027, 2, 27)

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun looks() = Look.entries
    }
}
