package pl.damiankaplon.splitit.balancing.internal

import org.assertj.core.api.Assertions.assertThat
import org.awaitility.Awaitility.await
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.mock.web.MockHttpServletResponse
import org.springframework.test.web.servlet.get
import pl.damiankaplon.splitit.IntegrationTest
import pl.damiankaplon.splitit.PLN
import pl.damiankaplon.splitit.kernel.ExpenseData
import pl.damiankaplon.splitit.kernel.UserId
import pl.damiankaplon.splitit.project.ExpenseEvent
import pl.damiankaplon.splitit.project.ExpenseEvent.Split
import pl.damiankaplon.splitit.project.ProjectEvent
import pl.damiankaplon.splitit.strictJsonMapper
import tools.jackson.module.kotlin.jacksonTypeRef
import java.time.Duration
import java.time.Instant
import java.util.UUID

/** Balance changes are committed, since subscribers learn about them only after a commit. */
class LiveDebtsIntegrationTest
    @Autowired
    constructor(
        private val handler: BalanceEventHandler,
    ) : IntegrationTest() {
        private val projectId = UUID.randomUUID()
        private val alice = "live-alice-${UUID.randomUUID()}"
        private val bob = "live-bob-${UUID.randomUUID()}"
        private val carol = "live-carol-${UUID.randomUUID()}"

        @BeforeEach
        fun createBalance() = handler.handle(ProjectEvent.ProjectCreated(projectId, alice))

        private fun subscribe(userId: String): MockHttpServletResponse =
            mockMvc
                .get("/test/live-debts/$projectId/$userId") { with(asUser(userId)) }
                .andExpect { request { asyncStarted() } }
                .andReturn()
                .response

        private fun MockHttpServletResponse.debtsSent(): List<List<Debt>> =
            Regex("event:debts\ndata:(.*)\n")
                .findAll(contentAsString)
                .map { strictJsonMapper.readValue(it.groupValues[1], jacksonTypeRef<List<Debt>>()) }
                .toList()

        private fun MockHttpServletResponse.balancesSent(): List<OwnBalance> =
            Regex("event:balance\ndata:(.*)\n")
                .findAll(contentAsString)
                .map { strictJsonMapper.readValue(it.groupValues[1], OwnBalance::class.java) }
                .toList()

        private fun aliceSplitsWithBob(amount: Int) =
            handler.handle(
                ExpenseEvent.ExpenseCreated(
                    projectId = projectId,
                    expenseId = UUID.randomUUID(),
                    payer = UserId(alice),
                    data = ExpenseData("Dinner", Instant.parse("2026-12-18T19:00:00Z"), amount, PLN),
                    tag = null,
                    splits = listOf(Split(UserId(alice), amount / 2), Split(UserId(bob), amount / 2)),
                ),
            )

        private fun eventually(assertion: () -> Unit) = await().atMost(Duration.ofSeconds(5)).untilAsserted(assertion)

        @Test
        fun `a subscriber gets their debts at once and again after every change`() {
            val stream = subscribe(bob)
            assertThat(stream.debtsSent()).containsExactly(emptyList())

            aliceSplitsWithBob(40_00)
            eventually {
                assertThat(stream.debtsSent()).containsExactly(emptyList(), listOf(Debt(bob, alice, 20_00)))
            }

            aliceSplitsWithBob(10_00)
            eventually { assertThat(stream.debtsSent()).last().isEqualTo(listOf(Debt(bob, alice, 25_00))) }
        }

        @Test
        fun `a subscriber gets their own balance at once and again after every change`() {
            val aliceStream = subscribe(alice)
            val bobStream = subscribe(bob)
            val carolStream = subscribe(carol)

            aliceSplitsWithBob(40_00)

            eventually {
                assertThat(aliceStream.balancesSent()).containsExactly(OwnBalance(0), OwnBalance(20_00))
                assertThat(bobStream.balancesSent()).containsExactly(OwnBalance(0), OwnBalance(-20_00))
                assertThat(carolStream.balancesSent()).containsExactly(OwnBalance(0), OwnBalance(0))
            }
        }

        @Test
        fun `a subscriber gets only the debts they pay or are paid`() {
            val stream = subscribe(carol)

            aliceSplitsWithBob(40_00)

            eventually { assertThat(stream.debtsSent()).containsExactly(emptyList(), emptyList()) }
        }
    }
