package com.volan.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.volan.app.api.ApiProblem
import com.volan.app.api.Calls
import com.volan.app.api.sentence
import com.volan.app.generated.garage.v1.apis.CarsApi
import java.util.UUID

/**
 * Makes one call and shows what came back, for ShrunkCallsTest on the emulator. The tests cannot call the shrunk code themselves,
 * because it has no names left. It is not in the release and needs no rule for shrinking, so what works here works there.
 */
class TryCallsActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val calls = Calls(intent.getStringExtra("address")!!) { intent.getStringExtra("token") }
        val car = UUID.fromString(intent.getStringExtra("car"))
        setContent {
            var said by remember { mutableStateOf("") }
            LaunchedEffect(Unit) {
                said =
                    try {
                        calls.ask(::CarsApi) { getCar(car) }.run { "$name, $fuel, $year, $createdAt" }
                    } catch (e: ApiProblem) {
                        "${getString(e.sentence)} ${e.number}"
                    }
            }
            Text(said)
        }
    }
}
