package com.sushinbandha.emzi.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.sushinbandha.emzi.model.Call
import com.sushinbandha.emzi.model.TimelineEvent

// Screen stubs from the design proposal. Layout only; no data wiring yet.

/** 1. Calls: start recording up top, the list of calls under it. */
@Composable
fun CallsScreen(calls: List<Call>, onRecord: () -> Unit, onOpen: (Call) -> Unit) {
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Button(onClick = onRecord, modifier = Modifier.fillMaxWidth()) { Text("Start recording a call") }
        if (calls.isEmpty()) Text("No calls yet. Calls stay on this phone.")
        LazyColumn {
            items(calls, key = { it.id }) { c ->
                ListItem(headlineContent = { Text(c.title) }, supportingContent = { Text(c.status) }, modifier = Modifier.padding(vertical = 2.dp))
            }
        }
    }
}

/** 2. Recording: big timer, level meter, quick marks, pause and stop. Works with gloves on. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun RecordingScreen(elapsed: String, quickMarks: List<String>, paused: Boolean, onMark: (String) -> Unit, onPause: () -> Unit, onStop: () -> Unit) {
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text(if (paused) "Paused" else "Recording", style = MaterialTheme.typography.titleMedium)
        Text(elapsed, style = MaterialTheme.typography.displayMedium)
        Text("Say \"Emzi, mark\" and what happened to drop a mark hands-free.")
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            quickMarks.forEach { m -> AssistChip(onClick = { onMark(m) }, label = { Text(m) }) }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedButton(onClick = onPause) { Text(if (paused) "Resume" else "Pause") }
            Button(onClick = onStop, colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error)) { Text("Stop and build the timeline") }
        }
    }
}

/** 3. Call: timeline first, then patient and vitals, transcript, and the report. */
@Composable
fun TimelineScreen(events: List<TimelineEvent>) {
    LazyColumn(Modifier.padding(16.dp)) {
        items(events, key = { it.id }) { e ->
            ListItem(overlineContent = { Text(e.kind.name) }, headlineContent = { Text(e.label) }, supportingContent = { e.detail?.let { Text(it) } })
        }
    }
}
