package com.sushinbandha.emzi.data

import com.sushinbandha.emzi.model.Call
import com.sushinbandha.emzi.model.Marker
import com.sushinbandha.emzi.model.Segment
import com.sushinbandha.emzi.model.TimelineEvent
import kotlinx.coroutines.flow.Flow
import java.io.File

// The seams the design proposal names. Each has one job, so the speech engine or the storage can be
// swapped without touching the screens.

/** Records from the mic in a foreground service so it keeps going with the screen off. */
interface CallRecorder {
    val elapsedSeconds: Flow<Double>
    val level: Flow<Float>
    fun start()
    fun pause()
    fun resume()
    fun mark(label: String)
    /** Stops and returns the audio file plus the marks, lined up with the audio's own time. */
    suspend fun stop(): Pair<File, List<Marker>>
}

/** Speech to text on the phone. No audio leaves the device. */
interface Transcriber {
    /** 0.0 to 1.0 while the model downloads the first time. */
    val modelProgress: Flow<Float>
    suspend fun transcribe(audio: File, model: String): List<Segment>
}

/** A port of lib/extract.ts, checked against the same test cases as the web app. */
interface Extractor {
    fun timeline(call: Call): List<TimelineEvent>
}

/** Calls and audio, stored encrypted on the device. */
interface CallStore {
    fun calls(): Flow<List<Call>>
    suspend fun save(call: Call)
    suspend fun delete(id: String)
    /** The same JSON backup format as the web app, so calls move between phone and desktop. */
    suspend fun exportBackup(includeAudio: Boolean): File
    suspend fun importBackup(file: File): Int
}
