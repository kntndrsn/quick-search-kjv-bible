package com.kntndrsn.quicksearchkjvbible.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.kntndrsn.quicksearchkjvbible.data.BookCatalog
import com.kntndrsn.quicksearchkjvbible.data.ChapterVisit
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit

@OptIn(ExperimentalMaterial3Api::class)
@Composable
internal fun RecentChaptersSheet(
    visits: List<ChapterVisit>,
    onClear: () -> Unit,
    onDismiss: () -> Unit,
    onSelect: (ChapterVisit) -> Unit
) {
    val zone = ZoneId.systemDefault()
    val today = LocalDate.now(zone)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(start = 16.dp, end = 8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("Recent chapters", modifier = Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
            TextButton(onClick = onClear, enabled = visits.isNotEmpty()) {
                Text("Clear")
            }
            IconButton(onClick = onDismiss) {
                Icon(Icons.Default.Close, contentDescription = "Close recent chapters")
            }
        }
        if (visits.isEmpty()) {
            Text("No recent chapters.", modifier = Modifier.padding(16.dp))
        } else {
            LazyColumn {
                items(visits, key = { "${it.bookId}:${it.chapter}" }) { visit ->
                    Row(
                        modifier = Modifier.fillMaxWidth()
                            .clickable { onSelect(visit) }
                            .heightIn(min = 48.dp)
                            .padding(horizontal = 16.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "${BookCatalog.bookById(visit.bookId).name} ${visit.chapter}",
                            modifier = Modifier.weight(1f),
                            style = MaterialTheme.typography.bodyLarge
                        )
                        Text(
                            visitAgeLabel(visit.visitedAtMillis, today, zone),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}

internal fun visitAgeLabel(visitedAtMillis: Long, today: LocalDate, zone: ZoneId): String {
    val visitDay = Instant.ofEpochMilli(visitedAtMillis).atZone(zone).toLocalDate()
    val days = ChronoUnit.DAYS.between(visitDay, today)
    val months = ChronoUnit.MONTHS.between(visitDay, today)
    return when {
        days <= 0 -> "Today"
        days < 7 -> "${days}d ago"
        months < 1 -> "${days / 7}w ago"
        months < 12 -> "${months}m ago"
        else -> "${months / 12}y ago"
    }
}
