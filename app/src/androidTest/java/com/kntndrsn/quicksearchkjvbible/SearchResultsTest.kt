package com.kntndrsn.quicksearchkjvbible

import androidx.compose.ui.test.assertHeightIsAtLeast
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertTextContains
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performImeAction
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.unit.dp
import com.kntndrsn.quicksearchkjvbible.data.UserPreferencesRepository
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.junit.Rule
import org.junit.Test

class SearchResultsTest {
    @get:Rule
    val compose = createAndroidComposeRule<MainActivity>()

    @Test
    fun keyboardSearchShowsReferenceResultsUntilSelected() {
        search("John 3:16")

        compose.onNodeWithTag("search_results_page").assertIsDisplayed().assertHeightIsAtLeast(261.dp)
        compose.waitUntil(5_000) {
            compose.onAllNodesWithTag("search_reference_result").fetchSemanticsNodes().isNotEmpty()
        }
        compose.onNodeWithTag("search_reference_result").assertIsDisplayed().performClick()

        compose.onNodeWithTag("search_results_page").assertDoesNotExist()
        compose.onNodeWithText("Chapter 3").assertIsDisplayed()
    }

    @Test
    fun keyboardSearchShowsBooksWithoutOpeningChapterPicker() {
        search("Genesis")

        compose.onNodeWithTag("search_results_page").assertIsDisplayed()
        compose.onNodeWithText("Choose chapter").assertDoesNotExist()
        compose.onNodeWithText("Tap to pick a chapter", substring = true).assertDoesNotExist()
        compose.onNodeWithTag("search_results").assertIsDisplayed()
        compose.onNodeWithContentDescription("Close search results").performClick()

        compose.onNodeWithTag("search_results_page").assertDoesNotExist()
    }

    @Test
    fun keyboardSearchWithNoMatchesStillShowsResultsPage() {
        search("zzzzzzzzzzzzzzzz")

        compose.onNodeWithTag("search_results_page").assertIsDisplayed()
        compose.onNodeWithText("No results found.").assertIsDisplayed()
    }

    @Test
    fun historyPromotesARevisitedChapterAndReopensTheSelectedChapter() {
        openReference("John 3:16")
        compose.onNodeWithTag("chapter_pager").performTouchInput { swipeLeft() }
        compose.waitUntil(5_000) {
            compose.onAllNodes(hasText("Chapter 4")).fetchSemanticsNodes().isNotEmpty()
        }
        openReference("John 3:17")

        compose.onNodeWithContentDescription("Recent chapters").performClick()
        val rows = compose.onAllNodes(hasText("Today") and hasClickAction())
        rows[0].assertTextContains("John 3")
        rows[1].assertTextContains("John 4").performClick()
        compose.onNodeWithText("Chapter 4").assertIsDisplayed()
        compose.onNodeWithContentDescription("Close recent chapters").assertDoesNotExist()

        val prefs = UserPreferencesRepository(compose.activity.applicationContext)
        runBlocking {
            withTimeout(5_000) {
                prefs.preferences.first { state ->
                    state.chapterHistory.take(2).map { it.bookId to it.chapter } == listOf(43 to 4, 43 to 3) &&
                        state.chapterHistory.count { it.bookId == 43 && it.chapter == 3 } == 1
                }
            }
        }
    }

    @Test
    fun clearHistoryEmptiesTheListWithoutResettingTheReadingPosition() {
        openReference("John 3:16")
        val prefs = UserPreferencesRepository(compose.activity.applicationContext)
        compose.onNodeWithContentDescription("Recent chapters").performClick()
        compose.onNodeWithText("Clear").performClick()
        compose.onNodeWithText("No recent chapters.").assertIsDisplayed()
        compose.onNodeWithText("Clear").assertIsNotEnabled()
        runBlocking {
            withTimeout(5_000) {
                prefs.preferences.first {
                    it.historyWasCleared && it.chapterHistory.isEmpty() &&
                        it.location.bookId == 43 && it.location.chapter == 3 && it.location.highlightedVerse == 16
                }
            }
        }
        compose.onNodeWithContentDescription("Close recent chapters").performClick()
        openReference("Genesis 1:1")
        compose.onNodeWithContentDescription("Recent chapters").performClick()
        compose.onNode(hasText("Genesis 1") and hasClickAction()).assertIsDisplayed()
        compose.onNode(hasText("John 3") and hasClickAction()).assertDoesNotExist()
    }

    private fun openReference(reference: String) {
        search(reference)
        compose.waitUntil(5_000) {
            compose.onAllNodesWithTag("search_reference_result").fetchSemanticsNodes().isNotEmpty()
        }
        compose.onNodeWithTag("search_reference_result").performClick()
    }

    private fun search(query: String) {
        compose.waitUntil(10_000) {
            compose.onAllNodesWithTag("search_input").fetchSemanticsNodes().isNotEmpty()
        }
        compose.onNodeWithTag("search_input").performClick().performTextInput(query)
        compose.onNodeWithTag("search_input").performImeAction()
    }
}
