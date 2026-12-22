package pl.damiankaplon.splitit.project.core

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.jsonBody
import pl.damiankaplon.splitit.project.internal.MemberTotalsController.MemberTotalsResponse
import pl.damiankaplon.splitit.project.internal.Project
import pl.damiankaplon.splitit.project.internal.settlement.SettlementController.SettlementRequest
import pl.damiankaplon.splitit.project.internal.settlement.SettlementController.SettlementResponse
import pl.damiankaplon.splitit.strictResponseBody
import java.util.UUID

class MemberTotalsEndpointIntegrationTest : RollbackIntegrationTest() {
    private fun totals(
        project: Project,
        userId: String,
    ): List<MemberTotalsResponse> =
        mockMvc
            .get("/projects/${project.id}/members/totals") { with(asUser(userId)) }
            .andExpect { status { isOk() } }
            .strictResponseBody<List<MemberTotalsResponse>>()

    private fun requestSettlement(
        project: Project,
        debtorId: String,
        creditorId: String,
        amount: Int,
    ): UUID =
        mockMvc
            .post("/projects/${project.id}/settlements") {
                with(asUser(debtorId))
                jsonBody(SettlementRequest(creditorId, amount))
            }.andExpect { status { isCreated() } }
            .strictResponseBody<SettlementResponse>()
            .id

    @Test
    fun `every member gets their shares, what they covered and their balance`() {
        val project = testData.createProject("alice-id", "bob-id", "carol-id")
        testData.createExpense(project, "alice-id", amount = 900)
        testData.createExpense(project, "bob-id", amount = 300)

        assertThat(totals(project, "carol-id")).containsExactlyInAnyOrder(
            MemberTotalsResponse("alice-id", sharesTotal = 400, coveredTotal = 900, balance = 500),
            MemberTotalsResponse("bob-id", sharesTotal = 400, coveredTotal = 300, balance = -100),
            MemberTotalsResponse("carol-id", sharesTotal = 400, coveredTotal = 0, balance = -400),
        )
    }

    @Test
    fun `only confirmed settlements move the balance`() {
        val project = testData.createProject("alice-id", "bob-id")
        testData.createExpense(project, "alice-id", amount = 1000)
        val confirmed = requestSettlement(project, "bob-id", "alice-id", 300)
        mockMvc.post("/settlements/$confirmed/confirm") { with(asUser("alice-id")) }.andExpect { status { isOk() } }
        requestSettlement(project, "alice-id", "bob-id", 50)

        assertThat(totals(project, "alice-id")).containsExactlyInAnyOrder(
            MemberTotalsResponse("alice-id", sharesTotal = 500, coveredTotal = 1000, balance = 200),
            MemberTotalsResponse("bob-id", sharesTotal = 500, coveredTotal = 0, balance = -200),
        )
    }

    @Test
    fun `member totals are forbidden for non-members`() {
        val project = testData.createProject("alice-id")

        mockMvc
            .get("/projects/${project.id}/members/totals") { with(asUser("stranger-id")) }
            .andExpect { status { isForbidden() } }
    }
}
