package kr.deulimi.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import kr.deulimi.app.data.SettingsRepo
import kr.deulimi.app.ui.DeulimiTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        val settings = SettingsRepo(applicationContext)
        setContent {
            DeulimiTheme {
                Surface(Modifier.fillMaxSize().safeDrawingPadding()) { AppNav(settings) }
            }
        }
    }
}
