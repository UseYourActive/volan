package com.volan.app.costs

import androidx.room3.Dao
import androidx.room3.Entity
import androidx.room3.Insert
import androidx.room3.OnConflictStrategy
import androidx.room3.Query
import androidx.room3.Transaction

/** What the service said about one [time] of a car, without its kinds and months. */
@Entity(tableName = "costs", primaryKeys = ["carId", "time"])
data class CostsRow(
    val carId: String,
    val time: String,
    /** When it was read, in milliseconds. */
    val readAt: Long,
    /** The last day that counts, as days since 1970. */
    val until: Long,
    val totalCents: Long,
    val kilometres: Int? = null,
    val centsPer100Km: Long? = null,
)

/** The amount of one kind or one month of a [CostsRow]. */
@Entity(tableName = "cost", primaryKeys = ["carId", "time", "place"])
data class CostRow(
    val carId: String,
    val time: String,
    /** In the order of the service, the kinds first. */
    val place: Int,
    val month: Boolean,
    val name: String,
    val cents: Long,
)

/** The costs in the database of the garage, so that they leave the phone together with the cars. */
@Dao
interface CostsTables {
    @Query("SELECT * FROM costs WHERE carId = :carId")
    suspend fun costsRows(carId: String): List<CostsRow>

    @Query("SELECT * FROM cost WHERE carId = :carId ORDER BY time, place")
    suspend fun costRows(carId: String): List<CostRow>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun putCostsRow(row: CostsRow)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun putCostRows(rows: List<CostRow>)

    @Query("DELETE FROM cost WHERE carId = :carId AND time = :time")
    suspend fun removeCostRows(
        carId: String,
        time: String,
    )

    @Query("DELETE FROM costs WHERE carId = :carId")
    suspend fun removeCostsRowsOf(carId: String)

    @Query("DELETE FROM cost WHERE carId = :carId")
    suspend fun removeCostRowsOf(carId: String)

    @Query("DELETE FROM costs WHERE carId NOT IN (:inUse)")
    suspend fun removeCostsRowsBeside(inUse: List<String>)

    @Query("DELETE FROM cost WHERE carId NOT IN (:inUse)")
    suspend fun removeCostRowsBeside(inUse: List<String>)

    /** Every kept answer about the car, by its time. */
    @Transaction
    suspend fun costsOf(carId: String): Map<Time, CostsOfTime> {
        val parts = costRows(carId).groupBy { it.time }
        return costsRows(carId)
            .mapNotNull { row ->
                val time = Time.entries.find { it.name == row.time } ?: return@mapNotNull null
                val (months, kinds) = parts[row.time].orEmpty().partition { it.month }
                time to
                    CostsOfTime(
                        row.readAt,
                        row.until,
                        row.totalCents,
                        kinds.map { Cost(it.name, it.cents) },
                        months.map { Cost(it.name, it.cents) },
                        row.kilometres,
                        row.centsPer100Km,
                    )
            }.toMap()
    }

    @Transaction
    suspend fun putCosts(
        carId: String,
        time: Time,
        costs: CostsOfTime,
    ) {
        removeCostRows(carId, time.name)
        putCostsRow(
            CostsRow(carId, time.name, costs.readAt, costs.until, costs.totalCents, costs.kilometres, costs.centsPer100Km),
        )
        val rows = costs.kinds.map { it to false } + costs.months.map { it to true }
        putCostRows(rows.mapIndexed { i, (cost, month) -> CostRow(carId, time.name, i, month, cost.name, cost.cents) })
    }
}
