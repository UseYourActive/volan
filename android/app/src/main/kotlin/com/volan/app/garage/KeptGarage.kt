package com.volan.app.garage

import android.content.Context
import android.database.SQLException
import androidx.room3.Dao
import androidx.room3.Database
import androidx.room3.Entity
import androidx.room3.Insert
import androidx.room3.OnConflictStrategy
import androidx.room3.PrimaryKey
import androidx.room3.Query
import androidx.room3.Room
import androidx.room3.RoomDatabase
import androidx.room3.Transaction
import androidx.sqlite.driver.AndroidSQLiteDriver
import com.volan.app.costs.CostRow
import com.volan.app.costs.CostsRow
import com.volan.app.costs.CostsTables
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive

private const val FILE = "garage"

/** A car as the phone keeps it. A word that the service adds later, such as a fuel, stays as it came. */
@Entity(tableName = "car")
data class Car(
    @PrimaryKey val carId: String,
    val name: String,
    val plate: String? = null,
    val make: String? = null,
    val model: String? = null,
    val year: Int? = null,
    val fuel: String? = null,
    /** When it was read, in milliseconds. */
    val readAt: Long = 0,
    /** Its place in the list; null when only its page was opened, from a paper. */
    val place: Int? = null,
)

/**
 * A deadline of a paper: its end, or a part of its price that is not paid. So a paper can be there more than once. The days left
 * are never kept, because they are wrong a day later.
 */
@Entity(tableName = "paper", primaryKeys = ["paperId", "dueOn", "payment"])
data class Paper(
    val paperId: String,
    val carId: String,
    val carName: String,
    val kind: String,
    /** The last day it is good, or the last one to pay the part, as days since 1970. */
    val dueOn: Long,
    val place: Int = 0,
    /** Whether a part has to be paid. */
    val payment: Boolean = false,
)

/** That a list was read, and when. Without this row nobody knows whether an empty list means "none". */
@Entity(tableName = "reading")
data class Reading(
    @PrimaryKey val list: String,
    val readAt: Long,
    /** Where the next page of the cars begins; null when all are here. */
    val nextAfter: Long? = null,
) {
    companion object {
        const val CARS = "cars"
        const val PAPERS = "papers"
    }
}

@Dao
interface GarageTables : CostsTables {
    @Query("SELECT * FROM car WHERE place IS NOT NULL ORDER BY place")
    suspend fun cars(): List<Car>

    @Query("SELECT * FROM car WHERE carId = :carId")
    suspend fun car(carId: String): Car?

    @Query("SELECT * FROM paper ORDER BY place")
    suspend fun papers(): List<Paper>

    @Query("SELECT * FROM reading WHERE list = :list")
    suspend fun reading(list: String): Reading?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun put(reading: Reading)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun putCars(cars: List<Car>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun putPapers(papers: List<Paper>)

    @Query("DELETE FROM car WHERE place IS NOT NULL")
    suspend fun removeList()

    @Query("DELETE FROM car WHERE place IS NULL")
    suspend fun removeOpened()

    @Query("DELETE FROM car WHERE place IS NULL AND carId NOT IN (:inUse)")
    suspend fun removeOpenedBeside(inUse: List<String>)

    @Query("DELETE FROM car WHERE carId = :carId")
    suspend fun removeCar(carId: String)

    @Query("DELETE FROM paper")
    suspend fun removePapers()

    @Query("DELETE FROM paper WHERE carId = :carId")
    suspend fun removePapersOf(carId: String)

    /** The [cars] take the place of the whole list. When they are all there are, a car opened from a paper goes too. */
    @Transaction
    suspend fun replaceCars(
        cars: List<Car>,
        reading: Reading,
    ) {
        removeList()
        if (reading.nextAfter == null) removeOpened()
        putCars(cars)
        put(reading)
    }

    @Transaction
    suspend fun addCars(
        cars: List<Car>,
        reading: Reading,
    ) {
        putCars(cars)
        put(reading)
    }

    /** @param inUse every car that the person still has */
    @Transaction
    suspend fun replacePapers(
        papers: List<Paper>,
        reading: Reading,
        inUse: List<String>,
    ) {
        removeOpenedBeside(inUse)
        removeCostsRowsBeside(inUse)
        removeCostRowsBeside(inUse)
        removePapers()
        putPapers(papers)
        put(reading)
    }

    @Transaction
    suspend fun forgetCar(carId: String) {
        removeCar(carId)
        removePapersOf(carId)
        removeCostsRowsOf(carId)
        removeCostRowsOf(carId)
    }
}

/** Another form of these tables needs a higher number. The old ones are then thrown away and read again. */
@Database(
    entities = [Car::class, Paper::class, Reading::class, CostsRow::class, CostRow::class],
    version = 3,
    exportSchema = false,
)
abstract class GarageDatabase : RoomDatabase() {
    abstract fun tables(): GarageTables
}

/**
 * What was read last, in the area that only this app can read. It is a copy: whatever goes wrong with it, the app goes on with
 * what the service says. [use] and [forget] are called on the main thread.
 */
class KeptGarage(
    private val context: Context,
    private val open: (Context) -> GarageDatabase = ::openFile,
) {
    private var database: GarageDatabase? = null

    private val beforeForgetting = mutableListOf<() -> Unit>()

    /** What [stop] does comes first when everything about the person goes, so that whoever still works for them stops. */
    fun onForget(stop: () -> Unit) {
        beforeForgetting += stop
    }

    /** Null when it cannot be read or written, also after a second try with an empty file. */
    suspend fun <T> use(work: suspend GarageTables.() -> T): T? {
        val used = database ?: open(context).also { database = it }
        return try {
            used.tables().work()
        } catch (_: SQLException) {
            againWithNothing(used, work)
        } catch (_: IllegalStateException) {
            // Room says so for tables of another form. A cancelled coroutine looks the same, and is passed on below
            againWithNothing(used, work)
        }
    }

    private suspend fun <T> againWithNothing(
        broken: GarageDatabase,
        work: suspend GarageTables.() -> T,
    ): T? {
        currentCoroutineContext().ensureActive()
        // Meanwhile the person signed out: this work belongs to nobody
        if (database !== broken) return null
        remove()
        val fresh = open(context).also { database = it }
        return try {
            fresh.tables().work()
        } catch (_: SQLException) {
            null
        } catch (_: IllegalStateException) {
            currentCoroutineContext().ensureActive()
            null
        }
    }

    /** Removes the files, not only what is in them. An answer that is still on its way finds its database closed. */
    fun forget() {
        beforeForgetting.forEach { it() }
        remove()
    }

    private fun remove() {
        database?.close()
        database = null
        context.deleteDatabase(FILE)
        // Room locks this one while it opens the other; Android does not know that they belong together
        context.getDatabasePath("$FILE.lck").delete()
    }

    private companion object {
        fun openFile(context: Context): GarageDatabase =
            Room
                .databaseBuilder<GarageDatabase>(context, FILE)
                .setDriver(AndroidSQLiteDriver())
                .fallbackToDestructiveMigration(dropAllTables = true)
                .build()
    }
}
