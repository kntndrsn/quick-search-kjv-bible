package com.kntndrsn.quicksearchkjvbible

import com.kntndrsn.quicksearchkjvbible.data.BookCatalog
import com.kntndrsn.quicksearchkjvbible.data.ChapterHistory
import com.kntndrsn.quicksearchkjvbible.data.ChapterVisit
import com.kntndrsn.quicksearchkjvbible.ui.visitAgeLabel
import java.time.LocalDate
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Test

class ChapterHistoryTest {
    @Test
    fun revisitPromotesOnlyTheMatchingBookAndChapterAndRefreshesItsTime() {
        val john3 = ChapterVisit(43, 3, 10)
        val mark3 = ChapterVisit(41, 3, 20)
        val john4 = ChapterVisit(43, 4, 20)
        val again = john3.copy(visitedAtMillis = 30)
        val visits = listOf(john3, mark3, john4, again, again)
            .fold(emptyList(), ChapterHistory::record)
        assertEquals(listOf(again, john4, mark3).take(ChapterHistory.MAX_RECENT_CHAPTERS), visits)
        assertEquals(visits, ChapterHistory.decode(ChapterHistory.encode(visits)))
    }

    @Test
    fun oldestChaptersAreDroppedWhenRecordingAndLoading() {
        val visits = BookCatalog.books.flatMap { book ->
            (1..book.chapterCount).map { chapter -> ChapterVisit(book.id, chapter, chapter.toLong()) }
        }.take(ChapterHistory.MAX_RECENT_CHAPTERS + 2)
        val expected = visits.reversed().take(ChapterHistory.MAX_RECENT_CHAPTERS)
        assertEquals(expected, visits.fold(emptyList(), ChapterHistory::record))
        assertEquals(expected, ChapterHistory.decode(ChapterHistory.encode(visits.reversed())))
        assertEquals(emptyList<ChapterVisit>(), ChapterHistory.decode(""))
    }

    @Test
    fun ageUsesLocalCalendarDaysAndWholeWeeks() {
        val zone = ZoneId.of("America/Chicago")
        val today = LocalDate.of(2026, 3, 9)
        fun label(days: Long): String {
            val instant = today.minusDays(days).atTime(23, 59).atZone(zone).toInstant()
            return visitAgeLabel(instant.toEpochMilli(), today, zone)
        }
        assertEquals("Today", label(0))
        assertEquals("1d ago", label(1))
        assertEquals("2d ago", label(2))
        assertEquals("6d ago", label(6))
        assertEquals("1w ago", label(7))
        assertEquals("2w ago", label(14))
    }

    @Test
    fun olderAgesUseWholeCalendarMonthsThenYears() {
        val zone = ZoneId.of("America/Chicago")
        fun label(visitDay: LocalDate, today: LocalDate = LocalDate.of(2026, 3, 9)): String {
            val instant = visitDay.atTime(23, 59).atZone(zone).toInstant()
            return visitAgeLabel(instant.toEpochMilli(), today, zone)
        }
        assertEquals("3w ago", label(LocalDate.of(2026, 2, 10)))
        assertEquals("1m ago", label(LocalDate.of(2026, 2, 9)))
        assertEquals("11m ago", label(LocalDate.of(2025, 3, 10)))
        assertEquals("1y ago", label(LocalDate.of(2025, 3, 9)))
        assertEquals("1y ago", label(LocalDate.of(2024, 3, 10)))
        assertEquals("3y ago", label(LocalDate.of(2023, 3, 9)))
        assertEquals("4w ago", label(LocalDate.of(2026, 1, 31), today = LocalDate.of(2026, 2, 28)))
    }
}
