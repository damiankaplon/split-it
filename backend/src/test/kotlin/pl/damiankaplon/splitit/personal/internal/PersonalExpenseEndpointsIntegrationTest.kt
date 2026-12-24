package pl.damiankaplon.splitit.personal.internal

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.delete
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pl.damiankaplon.splitit.PLN
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.jsonBody
import pl.damiankaplon.splitit.kernel.ExpenseData
import pl.damiankaplon.splitit.kernel.Tag
import pl.damiankaplon.splitit.kernel.UserId
import pl.damiankaplon.splitit.personal.internal.PersonalExpenseController.CurrencyResponse
import pl.damiankaplon.splitit.personal.internal.PersonalExpenseController.MergeTagsRequest
import pl.damiankaplon.splitit.personal.internal.PersonalExpenseController.PersonalExpensePage
import pl.damiankaplon.splitit.personal.internal.PersonalExpenseController.PersonalExpenseRequest
import pl.damiankaplon.splitit.personal.internal.PersonalExpenseController.PersonalExpenseResponse
import pl.damiankaplon.splitit.personal.internal.PersonalExpenseController.Source
import pl.damiankaplon.splitit.rawJsonBody
import pl.damiankaplon.splitit.strictResponseBody
import java.time.Instant
import java.util.UUID

class PersonalExpenseEndpointsIntegrationTest
    @Autowired
    constructor(
        private val expenses: PersonalExpenseRepository,
    ) : RollbackIntegrationTest() {
        /**
         * Each test uses its own user, since personal expenses are scoped to the
         * user only.
         */
        private fun newUser() = "user-${UUID.randomUUID()}"

        private fun createExpense(
            userId: String,
            body: PersonalExpenseRequest,
        ): UUID =
            mockMvc
                .post("/personal/expenses") {
                    with(asUser(userId))
                    jsonBody(body)
                }.andExpect { status { isCreated() } }
                .strictResponseBody<PersonalExpenseResponse>()
                .id

        private fun tagsOf(userId: String): List<String> =
            mockMvc
                .get("/personal/tags") { with(asUser(userId)) }
                .andExpect { status { isOk() } }
                .strictResponseBody<List<Tag>>()
                .map { it.name }

        private fun titles(
            userId: String,
            vararg params: Pair<String, String>,
        ): List<String> =
            mockMvc
                .get("/personal/expenses") {
                    with(asUser(userId))
                    params.forEach { (k, v) -> param(k, v) }
                }.andExpect { status { isOk() } }
                .strictResponseBody<PersonalExpensePage>()
                .items
                .map { it.title }

        @Test
        fun `user creates and reads a personal expense`() {
            val alice = newUser()

            val expenseId =
                createExpense(
                    alice,
                    PersonalExpenseRequest("Groceries", Instant.parse("2026-10-03T19:30:00Z"), 12050, "eur", "Food"),
                )

            val read =
                mockMvc
                    .get("/personal/expenses/$expenseId") { with(asUser(alice)) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<PersonalExpenseResponse>()

            assertThat(read.title).isEqualTo("Groceries")
            assertThat(read.date).isEqualTo(Instant.parse("2026-10-03T19:30:00Z"))
            assertThat(read.amount).isEqualTo(12050)
            assertThat(read.currency).isEqualTo(CurrencyResponse("EUR", 2))
            assertThat(read.tag).isEqualTo("Food")
            assertThat(read.source).isEqualTo(Source.MANUAL)
            assertThat(read.project).isNull()
        }

        @Test
        fun `a share of a project expense points to its project and project expense`() {
            val alice = newUser()
            val projectId = UUID.randomUUID()
            val projectExpenseId = UUID.randomUUID()
            val share =
                expenses.save(
                    ProjectPersonalExpense(
                        UserId(alice),
                        projectExpenseId,
                        projectId,
                        ExpenseData("Dinner", Instant.parse("2026-10-03T19:30:00Z"), 5000, PLN),
                        null,
                    ),
                )

            val read =
                mockMvc
                    .get("/personal/expenses/${share.id}") { with(asUser(alice)) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<PersonalExpenseResponse>()

            assertThat(read.source).isEqualTo(Source.PROJECT)
            assertThat(read.project).isEqualTo(PersonalExpenseResponse.Project(projectId, projectExpenseId))
        }

        @Test
        fun `invalid personal expense is rejected`() {
            val alice = newUser()

            listOf(
                """{"title":" ","date":"2026-10-03T10:00:00Z","amount":3000,"currency":"PLN"}""",
                """{"title":"Taxi","amount":3000,"currency":"PLN"}""",
                """{"title":"Taxi","date":"2026-10-03T10:00:00Z","amount":0,"currency":"PLN"}""",
                """{"title":"Taxi","date":"2026-10-03T10:00:00Z","amount":3000,"currency":"XYZ"}""",
                """{"title":"Taxi","date":"2026-10-03T10:00:00Z","amount":3000}""",
            ).forEach { body ->
                mockMvc
                    .post("/personal/expenses") {
                        with(asUser(alice))
                        rawJsonBody(body)
                    }.andExpect { status { isBadRequest() } }
            }
        }

        @Test
        fun `users see only their own expenses`() {
            val alice = newUser()
            val bob = newUser()
            createExpense(alice, PersonalExpenseRequest("Older", Instant.parse("2026-10-01T10:00:00Z"), 100, "PLN"))
            createExpense(alice, PersonalExpenseRequest("Newer", Instant.parse("2026-10-02T10:00:00Z"), 200, "PLN"))
            createExpense(bob, PersonalExpenseRequest("Bob's", Instant.parse("2026-10-02T10:00:00Z"), 200, "PLN"))

            val listed =
                mockMvc
                    .get("/personal/expenses") { with(asUser(alice)) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<PersonalExpensePage>()

            assertThat(listed.items.map { it.title }).containsExactly("Newer", "Older")
            assertThat(listed.totalElements).isEqualTo(2)
            assertThat(listed.hasNext).isFalse()
        }

        @Test
        fun `invalid paging parameters are rejected`() {
            val alice = asUser(newUser())

            mockMvc
                .get("/personal/expenses") {
                    with(alice)
                    param("page", "-1")
                }.andExpect { status { isBadRequest() } }
            mockMvc
                .get("/personal/expenses") {
                    with(alice)
                    param("size", "0")
                }.andExpect { status { isBadRequest() } }
            mockMvc
                .get("/personal/expenses") {
                    with(alice)
                    param("size", "101")
                }.andExpect { status { isBadRequest() } }
        }

        @Test
        fun `list filters are optional and combined`() {
            val alice = newUser()
            createExpense(
                alice,
                PersonalExpenseRequest("Pizza dinner", Instant.parse("2026-10-01T19:00:00Z"), 1, "PLN", "Food"),
            )
            createExpense(
                alice,
                PersonalExpenseRequest("Pizza lunch", Instant.parse("2026-10-03T12:00:00Z"), 1, "PLN", "Food"),
            )
            createExpense(
                alice,
                PersonalExpenseRequest("Museum", Instant.parse("2026-10-02T10:00:00Z"), 1, "PLN", "Culture"),
            )
            createExpense(alice, PersonalExpenseRequest("Taxi 100%", Instant.parse("2026-10-02T11:00:00Z"), 1, "PLN"))

            assertThat(titles(alice, "tag" to "food")).containsExactly("Pizza lunch", "Pizza dinner")
            assertThat(titles(alice, "title" to "PIZZA")).containsExactly("Pizza lunch", "Pizza dinner")
            assertThat(titles(alice, "title" to "%")).containsExactly("Taxi 100%")
            assertThat(
                titles(alice, "from" to "2026-10-02T00:00:00Z", "to" to "2026-10-02T23:59:59Z"),
            ).containsExactly("Taxi 100%", "Museum")
            assertThat(titles(alice)).hasSize(4)
        }

        @Test
        fun `tags are reused case-insensitively and scoped to the user`() {
            val alice = newUser()
            val bob = newUser()
            createExpense(alice, PersonalExpenseRequest("A", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN", "Food"))
            createExpense(
                alice,
                PersonalExpenseRequest("B", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN", " food "),
            )
            createExpense(alice, PersonalExpenseRequest("C", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN", "Bars"))

            assertThat(tagsOf(alice)).containsExactly("Bars", "Food")
            assertThat(tagsOf(bob)).isEmpty()
        }

        private fun mergeTags(
            userId: String,
            from: String,
            to: String,
        ) = mockMvc.post("/personal/tags/merge") {
            with(asUser(userId))
            jsonBody(MergeTagsRequest(from, to))
        }

        @Test
        fun `merging tags moves the user's expenses only and drops the first tag`() {
            val alice = newUser()
            val bob = newUser()
            createExpense(alice, PersonalExpenseRequest("A", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN", "Food"))
            createExpense(alice, PersonalExpenseRequest("B", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN", "Bars"))
            createExpense(bob, PersonalExpenseRequest("C", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN", "Food"))

            mergeTags(alice, "Food", "Bars").andExpect { status { isNoContent() } }

            assertThat(titles(alice, "tag" to "Bars").sorted().reversed()).containsExactly("B", "A")
            assertThat(titles(alice, "tag" to "Food")).isEmpty()
            assertThat(titles(bob, "tag" to "Food")).containsExactly("C")
            assertThat(tagsOf(alice)).containsExactly("Bars")
        }

        @Test
        fun `merging a tag into itself changes nothing and unknown tags are not found`() {
            val alice = newUser()
            createExpense(alice, PersonalExpenseRequest("A", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN", "Food"))

            mergeTags(alice, "Food", "food").andExpect { status { isNoContent() } }
            assertThat(titles(alice, "tag" to "Food")).containsExactly("A")
            mergeTags(alice, "Food", "Nope").andExpect { status { isNotFound() } }
        }

        @Test
        fun `user updates their expense`() {
            val alice = newUser()
            val expenseId =
                createExpense(
                    alice,
                    PersonalExpenseRequest("Dinner", Instant.parse("2026-10-03T19:30:00Z"), 100, "PLN", "Food"),
                )

            val updated =
                mockMvc
                    .put("/personal/expenses/$expenseId") {
                        with(asUser(alice))
                        jsonBody(PersonalExpenseRequest("Lunch", Instant.parse("2026-10-04T12:00:00Z"), 250, "JPY"))
                    }.andExpect { status { isOk() } }
                    .strictResponseBody<PersonalExpenseResponse>()

            assertThat(updated.title).isEqualTo("Lunch")
            assertThat(updated.date).isEqualTo(Instant.parse("2026-10-04T12:00:00Z"))
            assertThat(updated.amount).isEqualTo(250)
            assertThat(updated.currency).isEqualTo(CurrencyResponse("JPY", 0))
            assertThat(updated.tag).isNull()
        }

        @Test
        fun `user deletes their expense`() {
            val alice = newUser()
            val expenseId =
                createExpense(alice, PersonalExpenseRequest("A", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN"))

            mockMvc
                .delete("/personal/expenses/$expenseId") { with(asUser(alice)) }
                .andExpect { status { isNoContent() } }

            assertThat(expenses.existsById(expenseId)).isFalse()
            mockMvc
                .get("/personal/expenses/$expenseId") { with(asUser(alice)) }
                .andExpect { status { isNotFound() } }
        }

        @Test
        fun `another user's expense is not found`() {
            val alice = newUser()
            val expenseId =
                createExpense(alice, PersonalExpenseRequest("A", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN"))
            val stranger = asUser(newUser())

            mockMvc
                .get("/personal/expenses/$expenseId") { with(stranger) }
                .andExpect { status { isNotFound() } }
            mockMvc
                .put("/personal/expenses/$expenseId") {
                    with(stranger)
                    jsonBody(PersonalExpenseRequest("Hacked", Instant.parse("2026-10-01T10:00:00Z"), 1, "PLN"))
                }.andExpect { status { isNotFound() } }
            mockMvc
                .delete("/personal/expenses/$expenseId") { with(stranger) }
                .andExpect { status { isNotFound() } }

            assertThat(titles(alice)).containsExactly("A")
        }
    }
