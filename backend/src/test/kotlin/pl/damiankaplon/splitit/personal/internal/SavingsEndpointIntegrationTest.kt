package pl.damiankaplon.splitit.personal.internal

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.jsonBody
import pl.damiankaplon.splitit.personal.internal.IncomeController.IncomeRequest
import pl.damiankaplon.splitit.personal.internal.IncomeController.SavingsResponse
import pl.damiankaplon.splitit.personal.internal.PersonalExpenseController.PersonalExpenseRequest
import pl.damiankaplon.splitit.strictResponseBody
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

class SavingsEndpointIntegrationTest : RollbackIntegrationTest() {
    private fun newUser() = "user-${UUID.randomUUID()}"

    private fun post(
        userId: String,
        path: String,
        body: Any,
    ) = mockMvc
        .post(path) {
            with(asUser(userId))
            jsonBody(body)
        }.andExpect { status { isCreated() } }

    private fun income(
        userId: String,
        date: LocalDate,
        delimiting: Boolean,
        amount: Int,
        currency: String,
    ) = post(
        userId,
        "/personal/incomes",
        IncomeRequest("Salary", Instant.parse("${date}T08:00:00Z"), delimiting, amount, currency),
    )

    private fun expense(
        userId: String,
        date: LocalDate,
        amount: Int,
        currency: String,
    ) = post(
        userId,
        "/personal/expenses",
        PersonalExpenseRequest("Spend", Instant.parse("${date}T12:00:00Z"), amount, currency),
    )

    private fun savingsOf(
        userId: String,
        vararg params: Pair<String, String>,
    ): List<SavingsResponse> =
        mockMvc
            .get("/personal/savings") {
                with(asUser(userId))
                params.forEach { (k, v) -> param(k, v) }
            }.andExpect { status { isOk() } }
            .strictResponseBody<List<SavingsResponse>>()

    @Test
    fun `savings are grouped by currency and delimiting incomes`() {
        val alice = newUser()
        val today = LocalDate.now()
        income(alice, today.minusDays(60), true, 10000, "EUR")
        income(alice, today.minusDays(50), true, 10000, "PLN")
        income(alice, today.minusDays(20), true, 20000, "PLN")
        expense(alice, today.minusDays(55), 1000, "EUR")
        expense(alice, today.minusDays(40), 2500, "PLN")
        expense(alice, today.minusDays(10), 500, "PLN")

        val savings = savingsOf(alice)

        assertThat(savings.map { it.currency.code }).containsExactly("EUR", "PLN", "PLN")
        assertThat(savings.map { it.saved }).containsExactly(9000L, 19500L, 7500L)
        assertThat(savings[1].end).isNull()
    }

    @Test
    fun `periods older than the requested range are left out`() {
        val alice = newUser()
        val today = LocalDate.now()
        income(alice, today.minusYears(3), true, 10000, "PLN")
        income(alice, today.minusYears(2), true, 10000, "PLN")

        assertThat(savingsOf(alice)).hasSize(1)
        assertThat(savingsOf(alice, "from" to "${today.minusYears(4)}T00:00:00Z")).hasSize(2)
    }
}
