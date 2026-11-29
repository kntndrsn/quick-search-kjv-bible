package com.kntndrsn.quicksearchkjvbible.data

import android.util.Log

data class ChapterVisit(val bookId: Int, val chapter: Int, val visitedAtMillis: Long)

object ChapterHistory {
    const val MAX_RECENT_CHAPTERS = 10

    fun record(previous: List<ChapterVisit>, visit: ChapterVisit): List<ChapterVisit> =
        (sequenceOf(visit) + previous.asSequence().filterNot {
            it.bookId == visit.bookId && it.chapter == visit.chapter
        }).take(MAX_RECENT_CHAPTERS).toList()

    internal fun encode(visits: List<ChapterVisit>): String =
        visits.joinToString("\n") { "${it.bookId}:${it.chapter}:${it.visitedAtMillis}" }

    internal fun decode(value: String): List<ChapterVisit> = value.lineSequence()
        .filter { it.isNotEmpty() }
        .mapNotNull { line ->
            val fields = line.split(':')
            val bookId = fields.getOrNull(0)?.toIntOrNull()
            val chapter = fields.getOrNull(1)?.toIntOrNull()
            val time = fields.getOrNull(2)?.toLongOrNull()
            val book = bookId?.let(BookCatalog::bookById)
            if (fields.size == 3 && book != null && book.id == bookId &&
                chapter != null && chapter in 1..book.chapterCount && time != null
            ) {
                ChapterVisit(book.id, chapter, time)
            } else {
                Log.w("ChapterHistory", "Ignoring malformed stored chapter visit")
                null
            }
        }
        .distinctBy { it.bookId to it.chapter }
        .take(MAX_RECENT_CHAPTERS)
        .toList()
}
