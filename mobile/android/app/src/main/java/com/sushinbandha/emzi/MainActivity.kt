package com.sushinbandha.emzi

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.sushinbandha.emzi.ui.CallsScreen
import com.sushinbandha.emzi.ui.RecordingScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                var recording by remember { mutableStateOf(false) }
                if (recording)
                    RecordingScreen(
                        elapsed = "0:00",
                        quickMarks = listOf("Patient contact", "CPR started", "AED shock", "Medication given", "Patient moved", "Care transferred"),
                        paused = false,
                        onMark = {},
                        onPause = {},
                        onStop = { recording = false },
                    )
                else CallsScreen(calls = emptyList(), onRecord = { recording = true }, onOpen = {})
            }
        }
    }
}
