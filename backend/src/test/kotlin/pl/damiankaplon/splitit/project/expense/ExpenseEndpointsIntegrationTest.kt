package pl.damiankaplon.splitit.project.expense

import org.assertj.core.api.Assertions.assertThat
import org.assertj.core.api.Assertions.within
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.jsonBody
import pl.damiankaplon.splitit.kernel.Tag
import pl.damiankaplon.splitit.project.internal.Project
import pl.damiankaplon.splitit.project.internal.expense.ExpenseController.ExpensePage
import pl.damiankaplon.splitit.project.internal.expense.ExpenseController.ExpensePagePosition
import pl.damiankaplon.splitit.project.internal.expense.ExpenseController.ExpenseRequest
import pl.damiankaplon.splitit.project.internal.expense.ExpenseController.ExpenseResponse
import pl.damiankaplon.splitit.project.internal.expense.ExpenseController.ExpenseTotal
import pl.damiankaplon.splitit.project.internal.expense.ExpenseController.MergeTagsRequest
import pl.damiankaplon.splitit.project.internal.expense.ExpenseOrder
import pl.damiankaplon.splitit.project.internal.expense.ExpenseRepository
import pl.damiankaplon.splitit.project.internal.expense.TagTotal
import pl.damiankaplon.splitit.rawJsonBody
import pl.damiankaplon.splitit.strictResponseBody
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID

class ExpenseEndpointsIntegrationTest
    @Autowired
    constructor(
        private val expenses: ExpenseRepository,
    ) : RollbackIntegrationTest() {
        private fun projectWithMember(userId: String): Project = testData.createProject(userId)

        @Test
        fun `member creates and reads an expense`() {
            val project = projectWithMember("alice-id")

            val created =
                mockMvc
                    .post("/projects/${project.id}/expenses") {
                        with(asUser("alice-id"))
                        jsonBody(ExpenseRequest("Dinner", Instant.parse("2026-10-03T19:30:00Z"), 12050, "Food"))
                    }.andExpect { status { isCreated() } }
                    .strictResponseBody<ExpenseResponse>()

            val read =
                mockMvc
                    .get("/projects/${project.id}/expenses/${created.id}") { with(asUser("alice-id")) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<ExpenseResponse>()

            assertThat(read).isEqualTo(created)
            assertThat(read.title).isEqualTo("Dinner")
            assertThat(read.date).isEqualTo(Instant.parse("2026-10-03T19:30:00Z"))
            assertThat(read.amount).isEqualTo(12050)
            assertThat(read.tag).isEqualTo("Food")
            assertThat(read.createdBy).isEqualTo("alice-id")
            assertThat(read.createdAt).isCloseTo(Instant.now(), within(1, ChronoUnit.MINUTES))
        }

        @Test
        fun `editing an expense keeps when it was added`() {
            val project = projectWithMember("alice-id")
            val expenseId = testData.createExpense(project, "alice-id")
            val addedAt = expenses.findByIdAndProjectIdOrThrow(expenseId, project.id).createdAt

            val updated =
                mockMvc
                    .put("/projects/${project.id}/expenses/$expenseId") {
                        with(asUser("alice-id"))
                        jsonBody(ExpenseRequest("Lunch", Instant.parse("2024-01-01T12:00:00Z"), 500))
                    }.andExpect { status { isOk() } }
                    .strictResponseBody<ExpenseResponse>()

            assertThat(updated.createdAt).isEqualTo(addedAt)
        }

        @Test
        fun `expense lists how its amount was shared among the members`() {
            val project = projectWithMember("alice-id")
            testData.addMember(project, "bob-id")
            val expenseId = testData.createExpense(project, "alice-id", amount = 1000)

            val shown =
                mockMvc
                    .get("/projects/${project.id}/expenses/$expenseId") { with(asUser("alice-id")) }
                    .strictResponseBody<ExpenseResponse>()
            val listed =
                mockMvc
                    .get("/projects/${project.id}/expenses") { with(asUser("alice-id")) }
                    .strictResponseBody<ExpensePage>()
                    .items
                    .single()

            assertThat(shown.shares.associate { it.userId to it.amount }).isEqualTo(mapOf("alice-id" to 500, "bob-id" to 500))
            assertThat(listed.shares).isEqualTo(shown.shares)
        }

        @Test
        fun `tag is optional`() {
            val project = projectWithMember("alice-id")

            val created =
                mockMvc
                    .post("/projects/${project.id}/expenses") {
                        with(asUser("alice-id"))
                        jsonBody(ExpenseRequest("Taxi", Instant.parse("2026-10-03T10:00:00Z"), 3000))
                    }.andExpect { status { isCreated() } }
                    .strictResponseBody<ExpenseResponse>()

            val read =
                mockMvc
                    .get("/projects/${project.id}/expenses/${created.id}") { with(asUser("alice-id")) }
                    .strictResponseBody<ExpenseResponse>()

            assertThat(read.tag).isNull()
        }

        @Test
        fun `invalid expense is rejected`() {
            val project = projectWithMember("alice-id")

            mockMvc
                .post("/projects/${project.id}/expenses") {
                    with(asUser("alice-id"))
                    jsonBody(ExpenseRequest(" ", Instant.parse("2026-10-03T10:00:00Z"), 3000))
                }.andExpect { status { isBadRequest() } }

            mockMvc
                .post("/projects/${project.id}/expenses") {
                    with(asUser("alice-id"))
                    rawJsonBody("""{"title":"Taxi","amount":3000}""")
                }.andExpect { status { isBadRequest() } }
        }

        @Test
        fun `expenses are listed newest first`() {
            val project = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "Older", "2026-10-01T10:00:00Z", 100)
            testData.createExpense(project, "alice-id", "Newer", "2026-10-02T10:00:00Z", 200)

            val listed =
                mockMvc
                    .get("/projects/${project.id}/expenses") { with(asUser("alice-id")) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<ExpensePage>()

            assertThat(listed.items.map { it.title }).containsExactly("Newer", "Older")
            assertThat(listed.page).isEqualTo(0)
            assertThat(listed.totalElements).isEqualTo(2)
            assertThat(listed.hasNext).isFalse()
        }

        @Test
        fun `pages walk the whole list without gaps or duplicates`() {
            val project = projectWithMember("alice-id")
            // Two expenses share a date so the id tie-breaker is exercised across a page boundary
            val dates = listOf("2026-10-05", "2026-10-04", "2026-10-04", "2026-10-03", "2026-10-02")
            dates.forEachIndexed { i, date ->
                testData.createExpense(project, "alice-id", "E$i", "${date}T10:00:00Z", 1)
            }

            val seen =
                (0..2).flatMap { page ->
                    val listed =
                        mockMvc
                            .get("/projects/${project.id}/expenses") {
                                with(asUser("alice-id"))
                                param("page", "$page")
                                param("size", "2")
                                param("sort", ExpenseOrder.DATE.name)
                            }.andExpect { status { isOk() } }
                            .strictResponseBody<ExpensePage>()
                    assertThat(listed.page).isEqualTo(page)
                    assertThat(listed.totalElements).isEqualTo(5)
                    assertThat(listed.totalPages).isEqualTo(3)
                    assertThat(listed.hasNext).isEqualTo(page < 2)
                    listed.items.map { it.title }
                }

            assertThat(seen.toSet()).hasSize(5)
            assertThat(seen.filter { it in setOf("E0", "E3", "E4") }).containsExactly("E0", "E3", "E4")
            assertThat(seen.subList(1, 3).toSet()).isEqualTo(setOf("E1", "E2"))
        }

        @Test
        fun `expenses can be listed by when they were added, last added first`() {
            val project = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "Added first", "2026-10-02T10:00:00Z")
            testData.createExpense(project, "alice-id", "Added later, but backdated", "2024-10-01T10:00:00Z")

            fun titles(sort: ExpenseOrder?) =
                mockMvc
                    .get("/projects/${project.id}/expenses") {
                        with(asUser("alice-id"))
                        sort?.let { param("sort", it.name) }
                    }.andExpect { status { isOk() } }
                    .strictResponseBody<ExpensePage>()
                    .items
                    .map { it.title }

            assertThat(titles(null)).containsExactly("Added later, but backdated", "Added first")
            assertThat(titles(ExpenseOrder.CREATED_AT)).containsExactly("Added later, but backdated", "Added first")
            assertThat(titles(ExpenseOrder.DATE)).containsExactly("Added first", "Added later, but backdated")
        }

        @Test
        fun `an unknown sort is rejected`() {
            val project = projectWithMember("alice-id")

            mockMvc
                .get("/projects/${project.id}/expenses") {
                    with(asUser("alice-id"))
                    param("sort", "AMOUNT")
                }.andExpect { status { isBadRequest() } }
        }

        private fun locatedPage(
            projectId: UUID,
            expenseId: UUID,
            size: Int,
            sort: ExpenseOrder,
        ): Int =
            mockMvc
                .get("/projects/$projectId/expenses/page") {
                    with(asUser("alice-id"))
                    param("expenseId", "$expenseId")
                    param("size", "$size")
                    param("sort", sort.name)
                }.andExpect { status { isOk() } }
                .strictResponseBody<ExpensePagePosition>()
                .page

        private fun listedIds(
            projectId: UUID,
            page: Int,
            size: Int,
            sort: ExpenseOrder,
        ): List<UUID> =
            mockMvc
                .get("/projects/$projectId/expenses") {
                    with(asUser("alice-id"))
                    param("page", "$page")
                    param("size", "$size")
                    param("sort", sort.name)
                }.andExpect { status { isOk() } }
                .strictResponseBody<ExpensePage>()
                .items
                .map { it.id }

        @Test
        fun `located page of an expense lists that expense`() {
            val project = projectWithMember("alice-id")
            val size = 4
            // Dates repeat so the id tie-breaker decides the position across page boundaries
            val ids =
                (0 until 11).map { i ->
                    testData.createExpense(project, "alice-id", "E$i", "2026-10-0${1 + i / 3}T10:00:00Z", 1)
                }

            ExpenseOrder.entries.forEach { sort ->
                ids.forEach { id ->
                    val page = locatedPage(project.id, id, size, sort)
                    assertThat(listedIds(project.id, page, size, sort)).describedAs("$sort page $page").contains(id)
                }
            }
        }

        @Test
        fun `locating an expense of an unknown id or another project is not found`() {
            val project = projectWithMember("alice-id")
            val otherProject = testData.createProject("alice-id")
            val foreignExpense = testData.createExpense(otherProject, "alice-id")

            listOf(UUID.randomUUID(), foreignExpense).forEach { expenseId ->
                mockMvc
                    .get("/projects/${project.id}/expenses/page") {
                        with(asUser("alice-id"))
                        param("expenseId", "$expenseId")
                    }.andExpect { status { isNotFound() } }
            }
        }

        @Test
        fun `only a member can locate an expense and the page size must be valid`() {
            val project = projectWithMember("alice-id")
            val expenseId = testData.createExpense(project, "alice-id")

            mockMvc
                .get("/projects/${project.id}/expenses/page") {
                    with(asUser("stranger-id"))
                    param("expenseId", "$expenseId")
                }.andExpect { status { isForbidden() } }
            listOf("0", "101").forEach { size ->
                mockMvc
                    .get("/projects/${project.id}/expenses/page") {
                        with(asUser("alice-id"))
                        param("expenseId", "$expenseId")
                        param("size", size)
                    }.andExpect { status { isBadRequest() } }
            }
        }

        @Test
        fun `invalid paging parameters are rejected`() {
            val project = projectWithMember("alice-id")

            mockMvc
                .get("/projects/${project.id}/expenses") {
                    with(asUser("alice-id"))
                    param("page", "-1")
                }.andExpect { status { isBadRequest() } }
            mockMvc
                .get("/projects/${project.id}/expenses") {
                    with(asUser("alice-id"))
                    param("size", "0")
                }.andExpect { status { isBadRequest() } }
            mockMvc
                .get("/projects/${project.id}/expenses") {
                    with(asUser("alice-id"))
                    param("size", "101")
                }.andExpect { status { isBadRequest() } }
        }

        @Test
        fun `list filters are optional and combined`() {
            val project = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "Pizza dinner", "2026-10-01T19:00:00Z", 1, "Food")
            testData.createExpense(project, "alice-id", "Pizza lunch", "2026-10-03T12:00:00Z", 1, "Food")
            testData.createExpense(project, "alice-id", "Museum", "2026-10-02T10:00:00Z", 1, "Culture")
            testData.createExpense(project, "alice-id", "Taxi 100%", "2026-10-02T11:00:00Z", 1)

            fun titles(vararg params: Pair<String, String>): List<String> =
                mockMvc
                    .get("/projects/${project.id}/expenses") {
                        with(asUser("alice-id"))
                        params.forEach { (k, v) -> param(k, v) }
                    }.andExpect { status { isOk() } }
                    .strictResponseBody<ExpensePage>()
                    .items
                    .map { it.title }

            assertThat(titles("tag" to "food")).containsExactly("Pizza lunch", "Pizza dinner")
            assertThat(titles("title" to "PIZZA")).containsExactly("Pizza lunch", "Pizza dinner")
            // LIKE wildcards in the input are matched literally
            assertThat(titles("title" to "%")).containsExactly("Taxi 100%")
            assertThat(titles("title" to "_")).isEmpty()
            assertThat(titles("from" to "2026-10-02T00:00:00Z", "to" to "2026-10-02T23:59:59Z")).containsExactly("Taxi 100%", "Museum")
            assertThat(titles("tag" to "Food", "from" to "2026-10-02T00:00:00Z")).containsExactly("Pizza lunch")
            assertThat(titles()).hasSize(4)
        }

        @Test
        fun `tags are reused case-insensitively and listed for the drop-down`() {
            val project = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "A", "2026-10-01T10:00:00Z", 1, "Food")
            testData.createExpense(project, "alice-id", "B", "2026-10-01T10:00:00Z", 1, " food ")
            testData.createExpense(project, "alice-id", "C", "2026-10-01T10:00:00Z", 1, "Bars")

            val tags =
                mockMvc
                    .get("/projects/${project.id}/tags") { with(asUser("alice-id")) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<List<Tag>>()
            val listed =
                mockMvc
                    .get("/projects/${project.id}/expenses") { with(asUser("alice-id")) }
                    .strictResponseBody<ExpensePage>()

            assertThat(tags.map { it.name }).containsExactly("Bars", "Food")
            assertThat(tags.single { it.name == "Food" }.color)
                .isEqualTo(listed.items.single { it.title == "B" }.tagColor)
            assertThat(listed.items.single { it.title == "B" }.tag).isEqualTo("Food")
        }

        @Test
        fun `merging tags moves the expenses to the second tag and drops the first`() {
            val project = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "A", "2026-10-01T10:00:00Z", 1, "Food")
            testData.createExpense(project, "alice-id", "B", "2026-10-01T10:00:00Z", 1, "Bars")
            testData.createExpense(project, "alice-id", "C", "2026-10-01T10:00:00Z", 1, "Other")

            mockMvc
                .post("/projects/${project.id}/tags/merge") {
                    with(asUser("alice-id"))
                    jsonBody(MergeTagsRequest("Food", "Bars"))
                }.andExpect { status { isNoContent() } }

            val listed =
                mockMvc
                    .get("/projects/${project.id}/expenses") { with(asUser("alice-id")) }
                    .strictResponseBody<ExpensePage>()
            val tags =
                mockMvc
                    .get("/projects/${project.id}/tags") { with(asUser("alice-id")) }
                    .strictResponseBody<List<Tag>>()

            assertThat(listed.items.associate { it.title to it.tag }).isEqualTo(mapOf("A" to "Bars", "B" to "Bars", "C" to "Other"))
            assertThat(tags.map { it.name }).containsExactly("Bars", "Other")
        }

        @Test
        fun `merging a tag into itself changes nothing`() {
            val project = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "A", "2026-10-01T10:00:00Z", 1, "Food")

            mockMvc
                .post("/projects/${project.id}/tags/merge") {
                    with(asUser("alice-id"))
                    jsonBody(MergeTagsRequest("Food", "food"))
                }.andExpect { status { isNoContent() } }

            val tags =
                mockMvc
                    .get("/projects/${project.id}/tags") { with(asUser("alice-id")) }
                    .strictResponseBody<List<Tag>>()

            assertThat(tags).hasSize(1)
        }

        @Test
        fun `merging unknown tags is not found and non-members are forbidden`() {
            val project = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "A", "2026-10-01T10:00:00Z", 1, "Food")

            mockMvc
                .post("/projects/${project.id}/tags/merge") {
                    with(asUser("alice-id"))
                    jsonBody(MergeTagsRequest("Food", "Nope"))
                }.andExpect { status { isNotFound() } }
            mockMvc
                .post("/projects/${project.id}/tags/merge") {
                    with(asUser("mallory-id"))
                    jsonBody(MergeTagsRequest("Food", "Nope"))
                }.andExpect { status { isForbidden() } }
        }

        @Test
        fun `tags are scoped to the project`() {
            val rome = projectWithMember("alice-id")
            val paris = projectWithMember("alice-id")
            testData.createExpense(rome, "alice-id", "A", "2026-10-01T10:00:00Z", 1, "Food")

            val tags =
                mockMvc
                    .get("/projects/${paris.id}/tags") { with(asUser("alice-id")) }
                    .strictResponseBody<List<Tag>>()

            assertThat(tags).isEmpty()
        }

        @Test
        fun `any member updates an expense`() {
            val project = projectWithMember("alice-id")
            testData.addMember(project, "bob-id", "bob")
            val expenseId = testData.createExpense(project, "alice-id", "Dinner", "2026-10-03T19:30:00Z", 100, "Food")

            val updated =
                mockMvc
                    .put("/projects/${project.id}/expenses/$expenseId") {
                        with(asUser("bob-id"))
                        jsonBody(ExpenseRequest("Lunch", Instant.parse("2026-10-04T12:00:00Z"), 250))
                    }.andExpect { status { isOk() } }
                    .strictResponseBody<ExpenseResponse>()

            assertThat(updated.title).isEqualTo("Lunch")
            assertThat(updated.date).isEqualTo(Instant.parse("2026-10-04T12:00:00Z"))
            assertThat(updated.amount).isEqualTo(250)
            assertThat(updated.tag).isNull()

            // The previously used tag stays available in the drop-down
            val tags =
                mockMvc
                    .get("/projects/${project.id}/tags") { with(asUser("bob-id")) }
                    .strictResponseBody<List<Tag>>()
            assertThat(tags.map { it.name }).containsExactly("Food")
        }

        @Test
        fun `total sums all expenses of the project only`() {
            val project = projectWithMember("alice-id")
            val other = projectWithMember("alice-id")

            val empty =
                mockMvc
                    .get("/projects/${project.id}/expenses/total") { with(asUser("alice-id")) }
                    .strictResponseBody<ExpenseTotal>()
            assertThat(empty).isEqualTo(ExpenseTotal(0))

            testData.createExpense(project, "alice-id", "A", "2026-10-01T10:00:00Z", 2000000000)
            testData.createExpense(project, "alice-id", "B", "2026-10-02T10:00:00Z", 2000000000, "Food")
            testData.createExpense(other, "alice-id", "C", "2026-10-02T10:00:00Z", 5)

            val total =
                mockMvc
                    .get("/projects/${project.id}/expenses/total") { with(asUser("alice-id")) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<ExpenseTotal>()
            assertThat(total).isEqualTo(ExpenseTotal(4000000000))
            mockMvc
                .get("/projects/${project.id}/expenses/total") { with(asUser("stranger-id")) }
                .andExpect { status { isForbidden() } }
        }

        @Test
        fun `totals by tag sum the expenses within the inclusive day range, largest first`() {
            val project = projectWithMember("alice-id")
            val other = projectWithMember("alice-id")
            testData.createExpense(project, "alice-id", "Before", "2026-09-30T23:59:59Z", 1000, "Food")
            testData.createExpense(project, "alice-id", "Pizza", "2026-10-01T00:00:00Z", 100, "Food")
            testData.createExpense(project, "alice-id", "Pasta", "2026-10-31T23:59:59Z", 200, "food")
            testData.createExpense(project, "alice-id", "Museum", "2026-10-15T10:00:00Z", 500, "Culture")
            testData.createExpense(project, "alice-id", "Taxi", "2026-10-15T10:00:00Z", 50)
            testData.createExpense(project, "alice-id", "After", "2026-11-01T00:00:00Z", 1000, "Food")
            testData.createExpense(other, "alice-id", "Elsewhere", "2026-10-15T10:00:00Z", 1000, "Food")

            val totals =
                mockMvc
                    .get("/projects/${project.id}/expenses/totals-by-tag") {
                        with(asUser("alice-id"))
                        param("from", "2026-10-01T00:00:00Z")
                        param("to", "2026-10-31T23:59:59.999Z")
                    }.andExpect { status { isOk() } }
                    .strictResponseBody<List<TagTotal>>()

            assertThat(totals.map { it.tag }).containsExactly("Culture", "Food", null)
            assertThat(totals.map { it.total }).containsExactly(500L, 300L, 50L)
            assertThat(totals[0].tagColor).isNotNull()
            mockMvc
                .get("/projects/${project.id}/expenses/totals-by-tag") {
                    with(asUser("alice-id"))
                    param("from", "2026-10-02T00:00:00Z")
                    param("to", "2026-10-01T23:59:59.999Z")
                }.andExpect { status { isBadRequest() } }
            mockMvc
                .get("/projects/${project.id}/expenses/totals-by-tag") {
                    with(asUser("stranger-id"))
                    param("from", "2026-10-01T00:00:00Z")
                    param("to", "2026-10-31T23:59:59.999Z")
                }.andExpect { status { isForbidden() } }
        }

        @Test
        fun `member deletes an expense`() {
            val project = projectWithMember("alice-id")
            val expenseId = testData.createExpense(project, "alice-id", "A", "2026-10-01T10:00:00Z", 1)

            mockMvc
                .delete("/projects/${project.id}/expenses/$expenseId") { with(asUser("alice-id")) }
                .andExpect { status { isNoContent() } }

            assertThat(expenses.existsById(expenseId)).isFalse()
            mockMvc
                .get("/projects/${project.id}/expenses/$expenseId") { with(asUser("alice-id")) }
                .andExpect { status { isNotFound() } }
        }

        @Test
        fun `a member deletes the expense they created`() {
            val project = projectWithMember("alice-id")
            testData.addMember(project, "bob-id")
            val expenseId = testData.createExpense(project, "bob-id")

            mockMvc
                .delete("/projects/${project.id}/expenses/$expenseId") { with(asUser("bob-id")) }
                .andExpect { status { isNoContent() } }

            assertThat(expenses.existsById(expenseId)).isFalse()
        }

        @Test
        fun `the project owner deletes an expense another member created`() {
            val project = projectWithMember("alice-id")
            testData.addMember(project, "bob-id")
            val expenseId = testData.createExpense(project, "bob-id")

            mockMvc
                .delete("/projects/${project.id}/expenses/$expenseId") { with(asUser("alice-id")) }
                .andExpect { status { isNoContent() } }

            assertThat(expenses.existsById(expenseId)).isFalse()
        }

        @Test
        fun `a member who neither created the expense nor owns the project cannot delete it`() {
            val project = projectWithMember("alice-id")
            testData.addMember(project, "bob-id")
            testData.addMember(project, "carol-id")
            val expenseId = testData.createExpense(project, "bob-id")

            mockMvc
                .delete("/projects/${project.id}/expenses/$expenseId") { with(asUser("carol-id")) }
                .andExpect { status { isForbidden() } }

            assertThat(expenses.existsById(expenseId)).isTrue()
        }

        @Test
        fun `expense of another project is not found`() {
            val rome = projectWithMember("alice-id")
            val paris = projectWithMember("alice-id")
            val expenseId = testData.createExpense(rome, "alice-id", "A", "2026-10-01T10:00:00Z", 1)

            mockMvc
                .get("/projects/${paris.id}/expenses/$expenseId") { with(asUser("alice-id")) }
                .andExpect { status { isNotFound() } }
            mockMvc
                .delete("/projects/${paris.id}/expenses/$expenseId") { with(asUser("alice-id")) }
                .andExpect { status { isNotFound() } }
        }

        @Test
        fun `non-members are forbidden`() {
            val project = projectWithMember("alice-id")
            val expenseId = testData.createExpense(project, "alice-id", "A", "2026-10-01T10:00:00Z", 1)
            val stranger = asUser("stranger-id")

            mockMvc
                .post("/projects/${project.id}/expenses") {
                    with(stranger)
                    jsonBody(ExpenseRequest("A", Instant.parse("2026-10-01T10:00:00Z"), 1))
                }.andExpect { status { isForbidden() } }
            mockMvc.get("/projects/${project.id}/expenses") { with(stranger) }.andExpect { status { isForbidden() } }
            mockMvc
                .get("/projects/${project.id}/expenses/$expenseId") { with(stranger) }
                .andExpect { status { isForbidden() } }
            mockMvc
                .put("/projects/${project.id}/expenses/$expenseId") {
                    with(stranger)
                    jsonBody(ExpenseRequest("A", Instant.parse("2026-10-01T10:00:00Z"), 1))
                }.andExpect { status { isForbidden() } }
            mockMvc
                .delete("/projects/${project.id}/expenses/$expenseId") { with(stranger) }
                .andExpect { status { isForbidden() } }
            mockMvc.get("/projects/${project.id}/tags") { with(stranger) }.andExpect { status { isForbidden() } }
        }
    }
