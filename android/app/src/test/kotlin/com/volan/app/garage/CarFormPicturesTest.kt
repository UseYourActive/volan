package com.volan.app.garage

import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.performClick
import com.volan.app.Look
import com.volan.app.Pictures
import com.volan.app.R
import com.volan.app.api.ApiProblem
import com.volan.app.api.OwnCode
import com.volan.app.shared.Draft
import com.volan.app.shared.Entry
import com.volan.app.shared.Sending
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.RuntimeEnvironment

/** The form of a car in every state and look. */
@RunWith(ParameterizedRobolectricTestRunner::class)
class CarFormPicturesTest(
    look: Look,
) {
    @get:Rule
    val picture = Pictures(look, height = if (look.letters > 1) 2600 else 1100)

    private val makes = listOf("Alfa Romeo", "Audi", "BMW", "Citroën", "Dacia", "Škoda", "Toyota").map { Entry(it.lowercase(), it) }
    private val lists = CarChoices(Choices(makes), "toyota", Choices(listOf(Entry("corolla", "Corolla"), Entry("yaris", "Yaris"))))
    private val family
        get() =
            mapOf(
                "name" to
                    picture.say("Old van for the garden and everything that does not fit in it", "Старият бус за градината и всичко друго"),
                "make" to "Moskvich",
                "model" to "412",
                "modelOf" to "Moskvich",
                "plate" to "TEST 045",
                "year" to "1985",
                "fuel" to "PETROL",
            )

    @Test
    fun new() = form("page-car-form", Draft())

    @Test
    fun change() = form("page-car-form-change", Draft(family), isNew = false)

    @Test
    fun saving() = form("page-car-form-saving", Draft(typed = family), sending = Sending.State("1", working = true))

    @Test
    fun withoutConnection() =
        form("page-car-form-no-connection", Draft(typed = mapOf("name" to "Van"), kept = true), CarChoices(Choices(problem = noConnection)))

    @Test
    fun refused() =
        form(
            "page-car-form-refused",
            Draft(typed = mapOf("name" to "Van", "make" to "Toyota", "makeKey" to "toyota")),
            sending = Sending.State("1", problem = ApiProblem("UNEXPECTED", "0f8fad5b-d9cb-469f-a165-70867728950e", true)),
        )

    @Test
    fun modelsFailed() =
        form(
            "page-car-form-models-failed",
            Draft(typed = mapOf("name" to "Van", "make" to "Toyota", "makeKey" to "toyota")),
            lists.copy(models = Choices(problem = noConnection)),
        )

    @Test
    fun wrong() {
        form("page-car-form-wrong", Draft(typed = mapOf("make" to "Toy", "plate" to "TEST 045 TEST 045", "year" to "15"))) {
            press(R.string.car_add)
        }
    }

    /** Only as many as fit: a longer list scrolls, and its last visible row is then cut off on purpose. */
    @Test
    fun makes() =
        form("page-car-form-makes", Draft(typed = mapOf("name" to "Van")), lists.copy(makes = Choices(makes.take(3)))) {
            press(R.string.car_make, optional = true)
        }

    @Test
    fun chosenModel() =
        form(
            "page-car-form-chosen",
            Draft(
                typed =
                    mapOf(
                        "name" to "Van",
                        "make" to "Toyota",
                        "makeKey" to "toyota",
                        "model" to "Corolla",
                        "modelKey" to "corolla",
                        "modelOf" to "toyota",
                    ),
            ),
        ) { press(R.string.car_model, optional = true) }

    @Test
    fun archived() = form("page-car-form-archived", Draft(family), isNew = false, archived = true)

    @Test
    fun notRead() = form("page-car-form-not-read", null, isNew = false, notRead = noConnection)

    private fun form(
        name: String,
        draft: Draft?,
        lists: CarChoices = this.lists,
        sending: Sending.State = Sending.State(),
        isNew: Boolean = true,
        archived: Boolean = false,
        notRead: ApiProblem? = null,
        then: Pictures.() -> Unit = {},
    ) = picture.ofPage(name, { picture.then() }) {
        CarFormPage(
            CarFormShown(isNew, draft, lists, sending, notRead, archived = archived, lastYear = 2027),
            CarFormActions({
                draft
                    ?: Draft()
            }),
        )
    }

    private fun Pictures.press(
        text: Int,
        optional: Boolean = false,
    ) {
        val app = RuntimeEnvironment.getApplication()
        val said = app.getString(text).let { if (optional) app.getString(R.string.form_optional, it) else it }
        part.compose.onNode(hasText(said)).performClick()
    }

    companion object {
        private val noConnection = ApiProblem(OwnCode.NO_CONNECTION, againHelps = true)

        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0}")
        fun looks() = Look.entries
    }
}
