package com.volan.app.garage

import androidx.annotation.StringRes
import com.volan.app.R
import com.volan.app.api.ApiProblem
import com.volan.app.generated.garage.v1.models.CarDetails
import com.volan.app.generated.garage.v1.models.Fuel
import com.volan.app.shared.Draft
import com.volan.app.shared.Entry
import com.volan.app.shared.meant
import com.volan.app.generated.garage.v1.models.Car as CarOfTheService

private const val LONGEST_NAME = 60
private const val LONGEST_PLATE = 12
internal const val FIRST_YEAR = 1900
private val FOUR_DIGITS = Regex("[0-9]{4}")

/** The fields of the form, in its order. The names are those of the contract, so a refused one is found with its name. */
internal enum class CarField(
    val key: String,
) {
    NAME("name"),
    MAKE("make"),
    MODEL("model"),
    PLATE("plate"),
    YEAR("year"),
    FUEL("fuel"),
}

private const val MAKE_KEY = "makeKey"
private const val MODEL_KEY = "modelKey"

/** The make that the model in the form belongs to. */
private const val MODEL_OF = "modelOf"

/** What the service said about the car, as the form holds it. The make and its model go together: who changes one changes both. */
internal fun CarOfTheService.fields(): Map<String, String> =
    mapOf(
        CarField.NAME.key to name,
        CarField.PLATE.key to plate.orEmpty(),
        CarField.MAKE.key to make.orEmpty(),
        MAKE_KEY to makeKey.orEmpty(),
        CarField.MODEL.key to model.orEmpty(),
        MODEL_KEY to modelKey.orEmpty(),
        MODEL_OF to (makeKey ?: make).orEmpty(),
        CarField.YEAR.key to year?.toString().orEmpty(),
        CarField.FUEL.key to wordOf(fuel).orEmpty(),
    )

/** A fuel that the service added later has no word here, and the service refuses what the app would send for it. */
private fun wordOf(fuel: Fuel?) = fuel?.takeIf { fuelWord(it.value) != null }?.value

/** The word for a fuel of the contract; null for one that the service added later. */
@StringRes
internal fun fuelWord(fuel: String?) =
    when (fuel) {
        Fuel.PETROL.value -> R.string.fuel_petrol
        Fuel.DIESEL.value -> R.string.fuel_diesel
        Fuel.LPG.value -> R.string.fuel_lpg
        Fuel.CNG.value -> R.string.fuel_cng
        Fuel.ELECTRIC.value -> R.string.fuel_electric
        else -> null
    }

/** What the texts of the form mean. The rules are those of the service, so that a wrong value is explained before it is sent. */
internal class CarTyped(
    val draft: Draft,
) {
    operator fun get(field: CarField) = draft[field.key]

    val makeKey get() = draft[MAKE_KEY]
    val modelKey get() = if (modelFits) draft[MODEL_KEY] else ""
    val model get() = if (modelFits) this[CarField.MODEL] else ""

    /** Typed once, before there were lists; the car may keep it. */
    val oldMake get() = if (draft.before[MAKE_KEY].isNullOrEmpty()) draft.before[CarField.MAKE.key].orEmpty() else ""

    /** The service keeps an old model only as long as the make stays the same. */
    val oldModel get() =
        if (draft.before[MODEL_KEY].isNullOrEmpty() && make == draft.before[MODEL_OF]) draft.before[CarField.MODEL.key].orEmpty() else ""

    /** The make that counts: a chosen one or the old text. What is only half typed is none yet. */
    private val make get() = makeKey.ifEmpty { this[CarField.MAKE].trim().takeIf { it == oldMake.trim() }.orEmpty() }
    private val modelFits get() = make.isNotEmpty() && draft[MODEL_OF].trim() == make

    /** The model waits for the make. */
    val modelOff get() = makeKey.isEmpty() && oldModel.isEmpty()

    /** Whether a text stands there that is neither chosen nor the old one. */
    val makeOpen get() = makeKey.isEmpty() && this[CarField.MAKE].isNotBlank() && make.isEmpty()
    val modelOpen get() = !modelOff && modelKey.isEmpty() && model.isNotBlank() && model.trim() != oldModel.trim()

    fun typed(
        field: CarField,
        text: String,
    ): Draft =
        when (field) {
            CarField.MAKE -> {
                cars(
                    make = text,
                    makeKey = "",
                    model = this[CarField.MODEL],
                    modelKey = draft[MODEL_KEY],
                    of = draft[MODEL_OF],
                )
            }

            CarField.MODEL -> {
                cars(this[CarField.MAKE], makeKey, text, "", make)
            }

            else -> {
                draft.with(field.key to text)
            }
        }

    fun chosen(
        field: CarField,
        entry: Entry,
    ): Draft =
        when (field) {
            CarField.MAKE -> {
                val same = draft[MODEL_OF] == entry.key
                cars(
                    entry.name,
                    entry.key,
                    if (same) this[CarField.MODEL] else "",
                    if (same) draft[MODEL_KEY] else "",
                    entry.key,
                )
            }

            CarField.MODEL -> {
                cars(this[CarField.MAKE], makeKey, entry.name, entry.key, make)
            }

            else -> {
                draft.with(field.key to entry.key)
            }
        }

    /** A text that is exactly one entry counts as chosen. */
    fun settled(
        makes: List<Entry>?,
        models: List<Entry>?,
    ): CarTyped {
        val withMake = makes?.takeIf { makeOpen }?.meant(this[CarField.MAKE])?.let { CarTyped(chosen(CarField.MAKE, it)) } ?: this
        val entry = models?.takeIf { withMake.modelOpen }?.meant(withMake.model) ?: return withMake
        return CarTyped(withMake.chosen(CarField.MODEL, entry))
    }

    /** What to write in the field instead; null when it is right. The sentence for a year needs [FIRST_YEAR] and [lastYear]. */
    @StringRes
    fun wrong(
        field: CarField,
        lastYear: Int,
        lists: CarChoices,
    ): Int? {
        val text = this[field].trim()
        return when (field) {
            CarField.NAME -> {
                when {
                    text.isEmpty() -> R.string.car_name_missing
                    text.length > LONGEST_NAME -> R.string.car_name_long
                    else -> null
                }
            }

            CarField.PLATE -> {
                R.string.car_plate_long.takeIf { text.length > LONGEST_PLATE }
            }

            CarField.YEAR -> {
                val fits = FOUR_DIGITS.matches(text) && text.toInt() in FIRST_YEAR..lastYear
                R.string.car_year_wrong.takeIf { text.isNotEmpty() && !fits }
            }

            CarField.MAKE -> {
                notChosen(lists.makes).takeIf { makeOpen }
            }

            CarField.MODEL -> {
                notChosen(lists.models).takeIf { modelOpen }
            }

            CarField.FUEL -> {
                null
            }
        }
    }

    private fun notChosen(list: Choices) =
        if (list.problem != null && list.entries == null) R.string.list_failed_typed else R.string.list_not_chosen

    /** Only for a form without a wrong value. What is empty is left out, as the contract says it. */
    fun details() =
        CarDetails(
            name = this[CarField.NAME].trim(),
            plate = this[CarField.PLATE].trim().ifEmpty { null },
            makeKey = makeKey.ifEmpty { null },
            make = this[CarField.MAKE].trim().takeIf { makeKey.isEmpty() && it.isNotEmpty() },
            modelKey = modelKey.ifEmpty { null },
            model = model.trim().takeIf { modelKey.isEmpty() && it.isNotEmpty() },
            year = this[CarField.YEAR].trim().toIntOrNull(),
            fuel = Fuel.entries.find { it.value == this[CarField.FUEL] },
        )

    private fun cars(
        make: String,
        makeKey: String,
        model: String,
        modelKey: String,
        of: String,
    ) = draft.with(
        CarField.MAKE.key to make,
        MAKE_KEY to makeKey,
        CarField.MODEL.key to model,
        MODEL_KEY to modelKey,
        MODEL_OF to of,
    )
}

/** The fields that the service refused. Empty when the problem belongs above the form. */
internal fun ApiProblem.refused(): List<CarField> =
    when (code) {
        "MAKE_NOT_IN_LIST" -> listOf(CarField.MAKE)
        "MODEL_NOT_OF_MAKE" -> listOf(CarField.MODEL)
        else -> CarField.entries.filter { field -> fields.any { it.removeSuffix("Key") == field.key } }
    }
