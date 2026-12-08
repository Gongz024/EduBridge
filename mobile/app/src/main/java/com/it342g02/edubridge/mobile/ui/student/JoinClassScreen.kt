package com.it342g02.edubridge.mobile.ui.student

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.HourglassTop
import androidx.compose.material.icons.outlined.School
import androidx.compose.material.icons.outlined.SearchOff
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.it342g02.edubridge.mobile.data.model.SchoolClass
import com.it342g02.edubridge.mobile.data.model.User
import com.it342g02.edubridge.mobile.ui.components.ChipTone
import com.it342g02.edubridge.mobile.ui.components.EduCard
import com.it342g02.edubridge.mobile.ui.components.EduTextField
import com.it342g02.edubridge.mobile.ui.components.EmptyState
import com.it342g02.edubridge.mobile.ui.components.FormDialog
import com.it342g02.edubridge.mobile.ui.components.ListItemRow
import com.it342g02.edubridge.mobile.ui.components.LoadedList
import com.it342g02.edubridge.mobile.ui.components.LocalAppContainer
import com.it342g02.edubridge.mobile.ui.components.PageHeading
import com.it342g02.edubridge.mobile.ui.components.SectionHeader
import com.it342g02.edubridge.mobile.ui.components.StatusChip
import com.it342g02.edubridge.mobile.ui.components.rememberActionRunner
import com.it342g02.edubridge.mobile.ui.components.rememberLoader
import com.it342g02.edubridge.mobile.ui.theme.EduColors

private fun SchoolClass.meta() = listOfNotNull(gradeLevel, schoolYear).joinToString(" · ")

/**
 * Same as the web's Join a class menu: every class with its teacher; tapping one shows its
 * details and sends the teacher an enrollment request.
 */
@Composable
fun JoinClassScreen(user: User) {
    val repo = LocalAppContainer.current.repository
    val actions = rememberActionRunner()
    val loader = rememberLoader(user.id) { repo.joinCatalog(user.id!!) }
    var query by rememberSaveable { mutableStateOf("") }
    var selected by remember { mutableStateOf<SchoolClass?>(null) }

    LoadedList(loader) { catalog ->
        item { PageHeading("MY CLASSES", "Join a class", "Choose a class and ask its teacher to enroll you.") }

        val pending = catalog.requests.filter { it.status == "PENDING" }
        if (pending.isNotEmpty()) {
            item {
                EduCard {
                    SectionHeader("Waiting for approval")
                    pending.forEach { request ->
                        ListItemRow(
                            title = request.schoolClass?.className ?: "Class",
                            subtitle = request.schoolClass?.teacher?.fullName,
                            icon = Icons.Outlined.HourglassTop,
                        )
                    }
                }
            }
        }

        item { EduTextField("Search", query, { query = it }, placeholder = "Class or teacher name") }

        val search = query.trim().lowercase()
        val visible = catalog.classes.filter { c ->
            search.isEmpty() || listOfNotNull(c.className, c.teacher?.fullName, c.meta()).joinToString(" ").lowercase().contains(search)
        }
        if (visible.isEmpty()) {
            item { EduCard { EmptyState(Icons.Outlined.SearchOff, "No classes found") } }
        }
        items(visible, key = { it.id ?: it.hashCode().toLong() }) { c ->
            val status = catalog.statusOf(c)
            EduCard(onClick = { selected = c }, padding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)) {
                ListItemRow(
                    title = c.className ?: "Class",
                    subtitle = listOf(c.teacher?.fullName ?: "Teacher", c.meta()).filter { it.isNotBlank() }.joinToString(" · "),
                    icon = Icons.Outlined.School,
                ) {
                    when (status) {
                        "ENROLLED" -> StatusChip("Enrolled", ChipTone.Success)
                        "PENDING" -> StatusChip("Requested", ChipTone.Warning)
                    }
                }
            }
        }
    }

    val c = selected
    val catalog = loader.data
    if (c != null && catalog != null) {
        val status = catalog.statusOf(c)
        val canRequest = status != "ENROLLED" && status != "PENDING"
        FormDialog(
            title = c.className ?: "Class",
            confirmText = if (canRequest) "Request to enroll" else "Close",
            onDismiss = { selected = null },
            busy = actions.busy,
            onConfirm = {
                if (!canRequest) {
                    selected = null
                } else {
                    actions.run(
                        successMessage = "Request sent to ${c.teacher?.fullName ?: "the teacher"}.",
                        onSuccess = { selected = null; loader.reload() },
                    ) { repo.requestEnrollment(c.id!!) }
                }
            },
        ) {
            Detail("Teacher", c.teacher?.fullName)
            Detail("Teacher email", c.teacher?.email)
            Detail("Grade level", c.gradeLevel)
            Detail("School year", c.schoolYear)
            when (status) {
                "ENROLLED" -> Note("You are already enrolled in this class.")
                "PENDING" -> Note("Request sent. ${c.teacher?.fullName ?: "The teacher"} will accept or decline it.")
                "REJECTED" -> Note("Your last request was declined. You can ask again.")
            }
        }
    }
}

@Composable
private fun Detail(label: String, value: String?) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, style = MaterialTheme.typography.bodyMedium, color = EduColors.TextMuted)
        Text(value?.takeIf { it.isNotBlank() } ?: "—", style = MaterialTheme.typography.titleSmall)
    }
}

@Composable
private fun Note(text: String) {
    Column { Text(text, style = MaterialTheme.typography.bodySmall, color = EduColors.TextMuted) }
}
