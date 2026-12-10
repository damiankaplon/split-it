package pl.damiankaplon.splitit.personal.internal

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import pl.damiankaplon.splitit.PLN
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.kernel.ExpenseData
import pl.damiankaplon.splitit.kernel.UserId
import java.time.Instant
import java.util.UUID

class PersonalExpenseRepositoryIntegrationTest
    @Autowired
    constructor(
        private val expenses: PersonalExpenseRepository,
        private val tags: PersonalExpenseTagRepository,
    ) : RollbackIntegrationTest() {
        private fun newUser() = UserId("user-${UUID.randomUUID()}")

        private fun createExpense(
            owner: UserId,
            title: String,
            tag: String? = null,
        ) {
            val data = ExpenseData(title, Instant.parse("2026-10-03T19:30:00Z"), 1000, PLN)
            expenses.save(ManualPersonalExpense(owner, data, tag?.let { tags.findOrCreate(owner, it, "#22c55e") }))
        }

        @Test
        fun `suggests the tag of the owner's expenses with similar titles`() {
            val alice = newUser()
            createExpense(alice, "Biedronka Koszalin", tag = "Groceries")
            createExpense(alice, "Cinema City", tag = "Entertainment")

            assertThat(expenses.suggestTagName(alice, "Cinema")).isEqualTo("Entertainment")
            assertThat(expenses.suggestTagName(alice, "BIEDRONKA 4521 KOSZALIN")).isEqualTo("Groceries")
        }

        @Test
        fun `titles match regardless of case, accents and numbers, and while being typed`() {
            val alice = newUser()
            createExpense(alice, "Żabka", tag = "Groceries")
            createExpense(alice, "Biedronka", tag = "Transport")

            assertThat(expenses.suggestTagName(alice, "ZABKA Z5512 K.1")).isEqualTo("Groceries")
            assertThat(expenses.suggestTagName(alice, "Bied")).isEqualTo("Transport")
        }

        @Test
        fun `the tag of more similar expenses wins`() {
            val alice = newUser()
            repeat(3) { createExpense(alice, "Uber", tag = "Transport") }
            createExpense(alice, "Uber", tag = "Food")

            assertThat(expenses.suggestTagName(alice, "Uber")).isEqualTo("Transport")
        }

        @Test
        fun `nothing is suggested from unlike titles, untagged expenses, other owners or for a blank title`() {
            val alice = newUser()
            val bob = newUser()
            createExpense(alice, "Cinema City", tag = "Entertainment")
            createExpense(alice, "Biedronka")
            createExpense(bob, "Biedronka", tag = "Groceries")

            assertThat(expenses.suggestTagName(alice, "Biedronka")).isNull()
            assertThat(expenses.suggestTagName(alice, " ")).isNull()
        }
    }
