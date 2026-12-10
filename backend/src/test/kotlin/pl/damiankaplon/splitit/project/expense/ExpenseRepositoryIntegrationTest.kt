package pl.damiankaplon.splitit.project.expense

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.project.internal.expense.ExpenseRepository

class ExpenseRepositoryIntegrationTest
    @Autowired
    constructor(
        private val expenses: ExpenseRepository,
    ) : RollbackIntegrationTest() {
        @Test
        fun `suggests the tag of expenses with similar titles`() {
            val project = testData.createProject("alice-id")
            testData.createExpense(project, "alice-id", title = "Biedronka", tag = "Groceries")
            testData.createExpense(project, "alice-id", title = "Biedronka Koszalin", tag = "Groceries")
            testData.createExpense(project, "alice-id", title = "Cinema City", tag = "Entertainment")

            assertThat(expenses.suggestTagName(project.id, "Cinema")).isEqualTo("Entertainment")
            assertThat(expenses.suggestTagName(project.id, "BIEDRONKA 4521 KOSZALIN")).isEqualTo("Groceries")
        }

        @Test
        fun `titles match regardless of case, accents and numbers, and while being typed`() {
            val project = testData.createProject("alice-id")
            testData.createExpense(project, "alice-id", title = "Żabka", tag = "Groceries")
            testData.createExpense(project, "alice-id", title = "Biedronka", tag = "Transport")

            assertThat(expenses.suggestTagName(project.id, "ZABKA Z5512 K.1")).isEqualTo("Groceries")
            assertThat(expenses.suggestTagName(project.id, "Bied")).isEqualTo("Transport")
        }

        @Test
        fun `the tag of more similar expenses wins`() {
            val project = testData.createProject("alice-id")
            repeat(3) { testData.createExpense(project, "alice-id", title = "Uber", tag = "Transport") }
            testData.createExpense(project, "alice-id", title = "Uber", tag = "Food")

            assertThat(expenses.suggestTagName(project.id, "Uber")).isEqualTo("Transport")
        }

        @Test
        fun `nothing is suggested from unlike titles, untagged expenses, other projects or for a blank title`() {
            val project = testData.createProject("alice-id")
            val other = testData.createProject("alice-id")
            testData.createExpense(project, "alice-id", title = "Cinema City", tag = "Entertainment")
            testData.createExpense(project, "alice-id", title = "Biedronka")
            testData.createExpense(other, "alice-id", title = "Biedronka", tag = "Groceries")

            assertThat(expenses.suggestTagName(project.id, "Biedronka")).isNull()
            assertThat(expenses.suggestTagName(project.id, " ")).isNull()
        }
    }
