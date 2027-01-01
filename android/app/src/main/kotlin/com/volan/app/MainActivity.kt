package com.volan.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import com.volan.app.garage.GaragePages
import com.volan.app.signin.SignInPages
import com.volan.app.theme.AppTheme

class MainActivity : ComponentActivity() {
    private val app by lazy { application as VolanApp }
    private val signIn by lazy { app.signIn }
    private val browser = registerForActivityResult(StartActivityForResult()) { signIn.answered(it.data) }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        if (savedInstanceState == null) signIn.startedAnew()
        enableEdgeToEdge()
        setContent {
            val step by signIn.step.collectAsState()
            LaunchedEffect(signIn) { for (page in signIn.toOpen) browser.launch(page) }
            AppTheme { SignInPages(step, signIn) { GaragePages(it, app.garage, app.costs, app.days, signIn::signOut) } }
        }
    }
}
