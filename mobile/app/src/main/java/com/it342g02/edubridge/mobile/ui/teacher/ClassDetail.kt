package com.it342g02.edubridge.mobile.ui.teacher

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.items
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Assignment
import androidx.compose.material.icons.automirrored.outlined.MenuBook
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Campaign
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.FamilyRestroom
import androidx.compose.material.icons.outlined.EventAvailable
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Folder
import androidx.compose.material.icons.outlined.Groups
import androidx.compose.material.icons.outlined.PersonAdd
import androidx.compose.material.icons.outlined.School
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ScrollableTabRow
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRowDefaults
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import com.it342g02.edubridge.mobile.data.model.Homework
import com.it342g02.edubridge.mobile.data.model.Lesson
import com.it342g02.edubridge.mobile.data.model.LearningMaterial
import com.it342g02.edubridge.mobile.data.model.ParentStudent
import com.it342g02.edubridge.mobile.data.model.StudentClass
import com.it342g02.edubridge.mobile.ui.components.Avatar
import com.it342g02.edubridge.mobile.ui.components.ChipTone
import com.it342g02.edubridge.mobile.ui.components.ConfirmDialog
import com.it342g02.edubridge.mobile.ui.components.DateField
import com.it342g02.edubridge.mobile.ui.components.EduCard
import com.it342g02.edubridge.mobile.ui.components.EduTextField
import com.it342g02.edubridge.mobile.ui.components.EmptyState
import com.it342g02.edubridge.mobile.ui.components.FormDialog
import com.it342g02.edubridge.mobile.ui.components.IconTile
import com.it342g02.edubridge.mobile.ui.components.ListItemRow
import com.it342g02.edubridge.mobile.ui.components.Load
import com.it342g02.edubridge.mobile.ui.components.LoadedList
import com.it342g02.edubridge.mobile.ui.components.LocalAppContainer
import com.it342g02.edubridge.mobile.ui.components.PrimaryButton
import com.it342g02.edubridge.mobile.ui.components.SecondaryButton
import com.it342g02.edubridge.mobile.ui.components.StatusChip
import com.it342g02.edubridge.mobile.ui.components.rememberActionRunner
import com.it342g02.edubridge.mobile.ui.components.rememberLoader
import com.it342g02.edubridge.mobile.ui.theme.EduColors
import com.it342g02.edubridge.mobile.util.Dates
import java.time.LocalDate

private enum class ClassTab(val label: String) {
    Students("Students"), Lessons("Lessons"), Homework("Homework"), Missions("Missions"), Posts("Announcements")
}

private enum class CreateKind { Enroll, Lesson, Homework, Mission, Announcement }

// Same limits as the web homework form (src/utils/homeworkValidation.js) and the server.
private const val MAX_HOMEWORK_TITLE = 255
private const val MAX_HOMEWORK_INSTRUCTIONS = 16000

/** A delete waiting for the teacher to confirm it. */
private class PendingDelete(val title: String, val message: String, val done: String, val run: suspend () -> Unit)

@Composable
private fun EditDeleteButtons(what: String, onEdit: () -> Unit, onDelete: () -> Unit) {
    IconButton(onClick = onEdit) { Icon(Icons.Outlined.Edit, "Edit $what", tint = EduColors.TextMuted) }
    IconButton(onClick = onDelete) { Icon(Icons.Outlined.Delete, "Delete $what", tint = EduColors.TextLight) }
}

@Composable
fun ClassDetailScreen(
    classId: Long,
    onTakeAttendance: (Long) -> Unit,
    onOpenStudent: (Long) -> Unit,
    onOpenHomework: (Long) -> Unit,
    onOpenMission: (Long) -> Unit,
) {
    val repo = LocalAppContainer.current.repository
    val actions = rememberActionRunner()
    val loader = rememberLoader(classId) { repo.classDetail(classId) }

    var tab by rememberSaveable { mutableStateOf(ClassTab.Students) }
    var creating by rememberSaveable { mutableStateOf<CreateKind?>(null) }
    var openLessonId by rememberSaveable { mutableStateOf<Long?>(null) }
    var removing by remember { mutableStateOf<StudentClass?>(null) }
    // set while the Lesson / Homework dialog edits an existing item instead of creating one
    var editingLesson by remember { mutableStateOf<Lesson?>(null) }
    var editingHomework by remember { mutableStateOf<Homework?>(null) }
    var deleting by remember { mutableStateOf<PendingDelete?>(null) }
    var parentsFor by remember { mutableStateOf<StudentClass?>(null) }

    LoadedList(loader) { d ->
        item {
            EduCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconTile(Icons.Outlined.School, 44.dp)
                    Spacer(Modifier.width(12.dp))
                    Column(Modifier.weight(1f)) {
                        Text(d.schoolClass.className ?: "Class", style = MaterialTheme.typography.titleLarge)
                        Text(
                            listOfNotNull(d.schoolClass.gradeLevel, d.schoolClass.schoolYear).joinToString(" · "),
                            style = MaterialTheme.typography.bodySmall,
                        )
                    }
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    StatusChip("${d.enrollments.size} students", ChipTone.Primary)
                    StatusChip("${d.homework.size} homework")
                    StatusChip("${d.missions.size} missions")
                }
                Spacer(Modifier.height(14.dp))
                PrimaryButton("Take attendance", { onTakeAttendance(classId) }, icon = Icons.Outlined.EventAvailable)
                Spacer(Modifier.height(8.dp))
                // the Announcements tab sits off-screen in the tab row, so posting is also reachable from here
                SecondaryButton(
                    "Post announcement",
                    { tab = ClassTab.Posts; creating = CreateKind.Announcement },
                    Modifier.fillMaxWidth(),
                    Icons.Outlined.Campaign,
                )
            }
        }

        item {
            ScrollableTabRow(
                selectedTabIndex = tab.ordinal,
                containerColor = EduColors.Background,
                contentColor = EduColors.PrimaryDark,
                edgePadding = 0.dp,
                divider = {},
                indicator = { positions ->
                    TabRowDefaults.SecondaryIndicator(
                        Modifier.tabIndicatorOffset(positions[tab.ordinal]),
                        color = EduColors.Primary,
                    )
                },
            ) {
                ClassTab.entries.forEach { t ->
                    Tab(
                        selected = t == tab,
                        onClick = { tab = t },
                        text = {
                            Text(
                                if (t == ClassTab.Students && d.requests.isNotEmpty()) "${t.label} (${d.requests.size} new)" else t.label,
                                style = MaterialTheme.typography.labelLarge,
                                color = if (t == tab) EduColors.PrimaryDark else EduColors.TextMuted,
                            )
                        },
                    )
                }
            }
        }

        when (tab) {
            ClassTab.Students -> {
                if (d.requests.isNotEmpty()) {
                    item {
                        EduCard {
                            Text("Enrollment requests (${d.requests.size})", style = MaterialTheme.typography.titleMedium)
                            d.requests.forEach { request ->
                                val name = request.student?.fullName ?: "Student"
                                ListItemRow(
                                    title = name,
                                    subtitle = listOfNotNull(request.student?.email, request.requestedAt?.let { "Asked ${Dates.formatDate(it)}" })
                                        .joinToString(" · "),
                                    leading = { Avatar(request.student?.initials ?: "") },
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    PrimaryButton(
                                        "Accept",
                                        {
                                            actions.run("$name is now enrolled.", onSuccess = loader.reload) {
                                                repo.answerEnrollment(request.id!!, accept = true)
                                            }
                                        },
                                        Modifier.weight(1f),
                                        loading = actions.busy,
                                        icon = Icons.Outlined.Check,
                                    )
                                    SecondaryButton(
                                        "Reject",
                                        {
                                            actions.run("Declined $name's request.", onSuccess = loader.reload) {
                                                repo.answerEnrollment(request.id!!, accept = false)
                                            }
                                        },
                                        Modifier.weight(1f).height(46.dp),
                                        Icons.Outlined.Close,
                                    )
                                }
                            }
                        }
                    }
                }
                item { SecondaryButton("Enroll student", { creating = CreateKind.Enroll }, Modifier.fillMaxWidth(), Icons.Outlined.PersonAdd) }
                if (d.enrollments.isEmpty()) {
                    item { EduCard { EmptyState(Icons.Outlined.Groups, "No students yet", "Enroll students to track attendance and grades.") } }
                }
                items(d.enrollments, key = { "e${it.id}" }) { e ->
                    val parentNames = d.parentLinks.filter { it.student?.id == e.student?.id }.mapNotNull { it.parent?.fullName }
                    EduCard(onClick = { onOpenStudent(e.id!!) }, padding = PaddingValues(horizontal = 12.dp, vertical = 4.dp)) {
                        ListItemRow(
                            title = e.student?.fullName ?: "Student",
                            subtitle = if (parentNames.isEmpty()) "No parent linked" else "Parents: ${parentNames.joinToString()}",
                            leading = { Avatar(e.student?.initials ?: "") },
                        ) {
                            IconButton(onClick = { parentsFor = e }) {
                                Icon(Icons.Outlined.FamilyRestroom, "Manage parents", tint = EduColors.Primary)
                            }
                            IconButton(onClick = { removing = e }) {
                                Icon(Icons.Outlined.Delete, "Remove from class", tint = EduColors.TextLight)
                            }
                        }
                    }
                }
            }

            ClassTab.Lessons -> {
                item { SecondaryButton("New lesson", { creating = CreateKind.Lesson }, Modifier.fillMaxWidth(), Icons.Outlined.Add) }
                if (d.lessons.isEmpty()) {
                    item { EduCard { EmptyState(Icons.AutoMirrored.Outlined.MenuBook, "No lessons yet", "Published lessons appear for students right away.") } }
                }
                items(d.lessons, key = { "l${it.id}" }) { l ->
                    EduCard(onClick = { openLessonId = l.id }) {
                        ListItemRow(
                            title = l.title ?: "Lesson",
                            subtitle = listOfNotNull(Dates.formatDate(l.publishedAt), l.learningObjective ?: l.description)
                                .joinToString(" · "),
                            icon = Icons.AutoMirrored.Outlined.MenuBook,
                        ) {
                            EditDeleteButtons(
                                "lesson",
                                onEdit = { editingLesson = l; creating = CreateKind.Lesson },
                                onDelete = {
                                    deleting = PendingDelete(
                                        "Delete lesson?",
                                        "Delete “${l.title}” and its learning materials and completion records?",
                                        "Lesson deleted",
                                    ) { repo.deleteLesson(l.id!!) }
                                },
                            )
                        }
                    }
                }
            }

            ClassTab.Homework -> {
                item { SecondaryButton("Assign homework", { creating = CreateKind.Homework }, Modifier.fillMaxWidth(), Icons.Outlined.Add) }
                if (d.homework.isEmpty()) {
                    item { EduCard { EmptyState(Icons.AutoMirrored.Outlined.Assignment, "No homework yet", "Students and parents are notified when you assign work.") } }
                }
                items(d.homework, key = { "h${it.id}" }) { h ->
                    EduCard(onClick = { onOpenHomework(h.id!!) }) {
                        ListItemRow(
                            title = h.title ?: "Homework",
                            subtitle = "${Dates.dueLabel(h.dueDate)} · Tap to review submissions",
                            icon = Icons.AutoMirrored.Outlined.Assignment,
                        ) {
                            EditDeleteButtons(
                                "homework",
                                onEdit = { editingHomework = h; creating = CreateKind.Homework },
                                onDelete = {
                                    deleting = PendingDelete(
                                        "Delete homework?",
                                        "Delete “${h.title}” and all of its student submissions? This cannot be undone.",
                                        "Homework deleted",
                                    ) { repo.deleteHomework(h.id!!) }
                                },
                            )
                        }
                    }
                }
            }

            ClassTab.Missions -> {
                item { SecondaryButton("New family mission", { creating = CreateKind.Mission }, Modifier.fillMaxWidth(), Icons.Outlined.Add) }
                if (d.missions.isEmpty()) {
                    item { EduCard { EmptyState(Icons.Outlined.FavoriteBorder, "No missions yet", "Missions are activities families complete together at home.") } }
                }
                items(d.missions, key = { "m${it.id}" }) { m ->
                    EduCard(onClick = { onOpenMission(m.id!!) }) {
                        ListItemRow(
                            title = m.title ?: "Mission",
                            subtitle = Dates.dueLabel(m.dueDate),
                            icon = Icons.Outlined.FavoriteBorder,
                        ) { StatusChip("${m.points ?: 0} pts", ChipTone.Success) }
                    }
                }
            }

            ClassTab.Posts -> {
                item { SecondaryButton("Post announcement", { creating = CreateKind.Announcement }, Modifier.fillMaxWidth(), Icons.Outlined.Add) }
                if (d.announcements.isEmpty()) {
                    item { EduCard { EmptyState(Icons.Outlined.Campaign, "No announcements", "Share updates with students and parents.") } }
                }
                items(d.announcements, key = { "a${it.id}" }) { a ->
                    EduCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(a.title ?: "Announcement", style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                            if (a.priority.equals("HIGH", true)) StatusChip("Important", ChipTone.Warning)
                            IconButton(onClick = {
                                deleting = PendingDelete(
                                    "Delete announcement?",
                                    "Delete “${a.title}”? Students and parents will no longer see it.",
                                    "Announcement deleted",
                                ) { repo.deleteAnnouncement(a.id!!) }
                            }) { Icon(Icons.Outlined.Delete, "Delete announcement", tint = EduColors.TextLight) }
                        }
                        Spacer(Modifier.height(4.dp))
                        Text(a.message ?: "", style = MaterialTheme.typography.bodyMedium)
                        Spacer(Modifier.height(6.dp))
                        Text(Dates.formatDateTime(a.createdAt), style = MaterialTheme.typography.bodySmall, color = EduColors.TextLight)
                    }
                }
            }
        }
    }

    val detail = (loader.state as? Load.Ready)?.data
    val close: () -> Unit = { creating = null; editingLesson = null; editingHomework = null }
    val done: () -> Unit = { close(); loader.reload() }

    when (creating) {
        CreateKind.Enroll -> EnrollDialog(
            enrolledIds = detail?.enrollments?.mapNotNull { it.student?.id }?.toSet() ?: emptySet(),
            onDismiss = { creating = null },
            onEnroll = { studentId ->
                actions.run("Student enrolled", onSuccess = done) { repo.enroll(classId, studentId) }
            },
        )

        CreateKind.Lesson -> {
            val editing = editingLesson
            var title by rememberSaveable { mutableStateOf(editing?.title ?: "") }
            var description by rememberSaveable { mutableStateOf(editing?.description ?: "") }
            var objective by rememberSaveable { mutableStateOf(editing?.learningObjective ?: "") }
            var content by rememberSaveable { mutableStateOf(editing?.content ?: "") }
            FormDialog(if (editing == null) "New lesson" else "Edit lesson", if (editing == null) "Publish" else "Save", close, {
                actions.run(if (editing == null) "Lesson published" else "Lesson updated", onSuccess = done) {
                    if (editing == null) {
                        repo.createLesson(classId, title.trim(), description.trim(), objective.trim(), content.trim())
                    } else {
                        repo.updateLesson(classId, editing, title.trim(), description.trim(), objective.trim(), content.trim())
                    }
                }
            }, confirmEnabled = title.isNotBlank(), busy = actions.busy) {
                EduTextField("Title", title, { title = it })
                EduTextField("Short description", description, { description = it })
                EduTextField("Learning objective", objective, { objective = it })
                EduTextField("Lesson content", content, { content = it }, singleLine = false, minLines = 4)
            }
        }

        CreateKind.Homework -> {
            val editing = editingHomework
            var title by rememberSaveable { mutableStateOf(editing?.title ?: "") }
            var description by rememberSaveable { mutableStateOf(editing?.description ?: "") }
            var due by remember {
                mutableStateOf(
                    if (editing == null) LocalDate.now().plusDays(7)
                    else Dates.parseDateTime(editing.dueDate)?.toLocalDate(),
                )
            }
            // the due time is 23:59 on the chosen day, so today still counts as "in the future"
            val dueError = when {
                due == null -> "A due date is required."
                due!!.isBefore(LocalDate.now()) -> "The due date must be today or later."
                else -> null
            }
            FormDialog(if (editing == null) "Assign homework" else "Edit homework", if (editing == null) "Assign" else "Save", close, {
                actions.run(if (editing == null) "Homework assigned" else "Homework updated", onSuccess = done) {
                    val dueIso = Dates.endOfDayIso(due!!)
                    if (editing == null) {
                        repo.createHomework(classId, title.trim(), description.trim(), dueIso)
                    } else {
                        repo.updateHomework(editing, title.trim(), description.trim(), dueIso)
                    }
                }
            }, confirmEnabled = title.isNotBlank() && description.isNotBlank() && dueError == null, busy = actions.busy) {
                EduTextField("Title", title, { title = it.take(MAX_HOMEWORK_TITLE) })
                EduTextField(
                    "Instructions",
                    description,
                    { description = it.take(MAX_HOMEWORK_INSTRUCTIONS) },
                    singleLine = false,
                    minLines = 3,
                )
                DateField("Due date", due) { due = it }
                dueError?.let { Text(it, color = EduColors.Danger, style = MaterialTheme.typography.bodySmall) }
            }
        }

        CreateKind.Mission -> {
            var title by rememberSaveable { mutableStateOf("") }
            var description by rememberSaveable { mutableStateOf("") }
            var objective by rememberSaveable { mutableStateOf("") }
            var instructions by rememberSaveable { mutableStateOf("") }
            var points by rememberSaveable { mutableStateOf("10") }
            var due by remember { mutableStateOf<LocalDate?>(LocalDate.now().plusDays(7)) }
            FormDialog("New family mission", "Create", { creating = null }, {
                actions.run("Family mission created", onSuccess = done) {
                    repo.createMission(
                        classId, title.trim(), description.trim(), objective.trim(), instructions.trim(),
                        points.toIntOrNull() ?: 0, Dates.endOfDayIso(due!!),
                    )
                }
            }, confirmEnabled = title.isNotBlank() && due != null, busy = actions.busy) {
                EduTextField("Title", title, { title = it }, placeholder = "e.g. Measure your kitchen")
                EduTextField("Description", description, { description = it }, singleLine = false, minLines = 2)
                EduTextField("Learning objective", objective, { objective = it })
                EduTextField("Instructions for families", instructions, { instructions = it }, singleLine = false, minLines = 3)
                EduTextField("Points", points, { points = it.filter(Char::isDigit) }, keyboardType = KeyboardType.Number)
                DateField("Due date", due) { due = it }
            }
        }

        CreateKind.Announcement -> {
            var title by rememberSaveable { mutableStateOf("") }
            var message by rememberSaveable { mutableStateOf("") }
            var important by rememberSaveable { mutableStateOf(false) }
            FormDialog("Post announcement", "Post", { creating = null }, {
                actions.run("Announcement posted", onSuccess = done) {
                    repo.createAnnouncement(classId, title.trim(), message.trim(), important)
                }
            }, confirmEnabled = title.isNotBlank() && message.isNotBlank(), busy = actions.busy) {
                EduTextField("Title", title, { title = it })
                EduTextField("Message", message, { message = it }, singleLine = false, minLines = 4)
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Mark as important", style = MaterialTheme.typography.bodyMedium, modifier = Modifier.weight(1f))
                    Switch(
                        checked = important,
                        onCheckedChange = { important = it },
                        colors = SwitchDefaults.colors(checkedTrackColor = EduColors.Primary),
                    )
                }
            }
        }

        null -> Unit
    }

    openLessonId?.let { lessonId ->
        val lesson = detail?.lessons?.firstOrNull { it.id == lessonId }
        if (lesson != null) LessonMaterialsDialog(lesson) { openLessonId = null }
    }

    parentsFor?.let { e ->
        ParentsDialog(
            enrollment = e,
            links = detail?.parentLinks.orEmpty().filter { it.student?.id == e.student?.id },
            onDismiss = { parentsFor = null },
            onLink = { parentId ->
                actions.run("Parent linked", onSuccess = loader.reload) { repo.linkParent(parentId, e.student?.id!!) }
            },
            onUnlink = { link ->
                actions.run("Parent unlinked", onSuccess = loader.reload) { repo.unlinkParent(link.id!!) }
            },
        )
    }

    deleting?.let { d ->
        ConfirmDialog(
            title = d.title,
            message = d.message,
            confirmText = "Delete",
            onDismiss = { deleting = null },
            onConfirm = {
                deleting = null
                actions.run(d.done, onSuccess = loader.reload) { d.run() }
            },
        )
    }

    removing?.let { e ->
        ConfirmDialog(
            title = "Remove student?",
            message = "${e.student?.fullName ?: "This student"} will be removed from the class roster.",
            confirmText = "Remove",
            onDismiss = { removing = null },
            onConfirm = {
                removing = null
                actions.run("Student removed", onSuccess = loader.reload) { repo.unenroll(e.id!!) }
            },
        )
    }
}

/** Link parent accounts to one enrolled student (and unlink them). */
@Composable
private fun ParentsDialog(
    enrollment: StudentClass,
    links: List<ParentStudent>,
    onDismiss: () -> Unit,
    onLink: (Long) -> Unit,
    onUnlink: (ParentStudent) -> Unit,
) {
    val repo = LocalAppContainer.current.repository
    val parents = rememberLoader(Unit) { repo.allParents() }
    var query by rememberSaveable { mutableStateOf("") }
    val linkedIds = links.mapNotNull { it.parent?.id }.toSet()

    FormDialog("Parents of ${enrollment.student?.fullName ?: "student"}", "Done", onDismiss, onDismiss) {
        Text("LINKED PARENTS", style = MaterialTheme.typography.labelSmall)
        if (links.isEmpty()) Text("No parent linked yet.", style = MaterialTheme.typography.bodySmall)
        links.forEach { link ->
            ListItemRow(
                title = link.parent?.fullName ?: "Parent",
                subtitle = link.parent?.email,
                leading = { Avatar(link.parent?.initials ?: "", 32.dp) },
            ) {
                IconButton(onClick = { onUnlink(link) }) {
                    Icon(Icons.Outlined.Delete, "Unlink parent", tint = EduColors.TextLight)
                }
            }
        }

        Text("LINK A PARENT", style = MaterialTheme.typography.labelSmall)
        EduTextField("Search", query, { query = it }, placeholder = "Name or email")
        when (val s = parents.state) {
            is Load.Loading -> Text("Loading parents...", style = MaterialTheme.typography.bodySmall)
            is Load.Error -> Text(s.message, color = EduColors.Danger, style = MaterialTheme.typography.bodySmall)
            is Load.Ready -> {
                val available = s.data
                    .filter { it.id !in linkedIds }
                    .filter {
                        query.isBlank() || it.fullName.contains(query, true) || (it.email ?: "").contains(query, true)
                    }
                if (available.isEmpty()) {
                    Text(
                        "No matching parent accounts. Parents appear here after they sign up.",
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                available.take(30).forEach { parent ->
                    ListItemRow(
                        title = parent.fullName,
                        subtitle = parent.email,
                        leading = { Avatar(parent.initials, 32.dp) },
                        onClick = { onLink(parent.id!!) },
                    ) { Icon(Icons.Outlined.PersonAdd, null, tint = EduColors.Primary) }
                }
            }
        }
    }
}

@Composable
private fun EnrollDialog(enrolledIds: Set<Long>, onDismiss: () -> Unit, onEnroll: (Long) -> Unit) {
    val repo = LocalAppContainer.current.repository
    val students = rememberLoader(Unit) { repo.allStudents() }
    var query by rememberSaveable { mutableStateOf("") }

    FormDialog("Enroll student", "Done", onDismiss, onDismiss) {
        EduTextField("Search", query, { query = it }, placeholder = "Name or email")
        when (val s = students.state) {
            is Load.Loading -> Text("Loading students...", style = MaterialTheme.typography.bodySmall)
            is Load.Error -> Text(s.message, color = EduColors.Danger, style = MaterialTheme.typography.bodySmall)
            is Load.Ready -> {
                val available = s.data
                    .filter { it.id !in enrolledIds }
                    .filter {
                        query.isBlank() || it.fullName.contains(query, true) || (it.email ?: "").contains(query, true)
                    }
                if (available.isEmpty()) {
                    Text(
                        "No matching student accounts. Students appear here after they sign up in the app.",
                        style = MaterialTheme.typography.bodySmall,
                    )
                }
                available.take(30).forEach { student ->
                    ListItemRow(
                        title = student.fullName,
                        subtitle = student.email,
                        leading = { Avatar(student.initials, 32.dp) },
                        onClick = { onEnroll(student.id!!) },
                    ) { Icon(Icons.Outlined.PersonAdd, null, tint = EduColors.Primary) }
                }
            }
        }
    }
}

@Composable
private fun LessonMaterialsDialog(lesson: Lesson, onDismiss: () -> Unit) {
    val repo = LocalAppContainer.current.repository
    val actions = rememberActionRunner()
    val materials = rememberLoader(lesson.id) { repo.materials(lesson.id!!) }
    var adding by rememberSaveable { mutableStateOf(false) }
    var editing by remember { mutableStateOf<LearningMaterial?>(null) }
    var deleting by remember { mutableStateOf<LearningMaterial?>(null) }
    var name by rememberSaveable { mutableStateOf("") }
    var description by rememberSaveable { mutableStateOf("") }
    var type by rememberSaveable { mutableStateOf("") }
    var url by rememberSaveable { mutableStateOf("") }

    FormDialog(
        title = lesson.title ?: "Lesson",
        confirmText = when {
            !adding -> "Close"
            editing != null -> "Save material"
            else -> "Add material"
        },
        busy = actions.busy,
        confirmEnabled = !adding
                || (name.isNotBlank() && description.isNotBlank() && type.isNotBlank() && url.isNotBlank()),
        onDismiss = onDismiss,
        onConfirm = {
            if (!adding) {
                onDismiss()
            } else {
                val target = editing
                actions.run(if (target == null) "Material added" else "Material updated", onSuccess = {
                    adding = false; editing = null; name = ""; description = ""; type = ""; url = ""; materials.reload()
                }) {
                    if (target == null) {
                        repo.addMaterial(lesson.id!!, name.trim(), description.trim(), type.trim(), url.trim())
                    } else {
                        repo.updateMaterial(lesson.id!!, target, name.trim(), description.trim(), type.trim(), url.trim())
                    }
                }
            }
        },
    ) {
        lesson.learningObjective?.let {
            Text("OBJECTIVE", style = MaterialTheme.typography.labelSmall)
            Text(it, style = MaterialTheme.typography.bodyMedium)
        }
        lesson.content?.let { Text(it, style = MaterialTheme.typography.bodyMedium) }

        Text("LEARNING MATERIALS", style = MaterialTheme.typography.labelSmall)
        val list = materials.data.orEmpty()
        if (materials.state is Load.Ready && list.isEmpty()) {
            Text("No materials yet.", style = MaterialTheme.typography.bodySmall)
        }
        list.forEach { m ->
            ListItemRow(
                title = m.materialName ?: "Material",
                subtitle = listOfNotNull(m.materialType, m.fileUrl).joinToString(" · "),
                icon = Icons.Outlined.Folder,
            ) {
                if (!adding) {
                    EditDeleteButtons(
                        "material",
                        onEdit = {
                            editing = m; adding = true
                            name = m.materialName ?: ""; description = m.description ?: ""
                            type = m.materialType ?: ""; url = m.fileUrl ?: ""
                        },
                        onDelete = { deleting = m },
                    )
                }
            }
        }

        if (adding) {
            EduTextField("Name", name, { name = it })
            EduTextField("Description", description, { description = it }, singleLine = false, minLines = 2)
            EduTextField("Type", type, { type = it }, placeholder = "PDF, Video, Link...")
            EduTextField("Link", url, { url = it }, keyboardType = KeyboardType.Uri, placeholder = "https://")
        } else {
            SecondaryButton("Add material", { adding = true }, Modifier.fillMaxWidth(), Icons.Outlined.Add)
        }
    }

    deleting?.let { m ->
        ConfirmDialog(
            title = "Delete material?",
            message = "Delete “${m.materialName}”?",
            confirmText = "Delete",
            onDismiss = { deleting = null },
            onConfirm = {
                deleting = null
                actions.run("Material deleted", onSuccess = materials.reload) { repo.deleteMaterial(m.id!!) }
            },
        )
    }
}
