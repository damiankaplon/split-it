package pl.damiankaplon.splitit.project.settlement

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.jsonBody
import pl.damiankaplon.splitit.project.internal.Project
import pl.damiankaplon.splitit.project.internal.settlement.Settlement
import pl.damiankaplon.splitit.project.internal.settlement.SettlementController.ConfirmedSettlementResponse
import pl.damiankaplon.splitit.project.internal.settlement.SettlementController.SettlementRequest
import pl.damiankaplon.splitit.project.internal.settlement.SettlementController.SettlementResponse
import pl.damiankaplon.splitit.rawJsonBody
import pl.damiankaplon.splitit.strictResponseBody
import java.util.UUID

/**
 * The settlement workflow. What a confirmed settlement does to the debts is
 * the balancing module's concern, which learns about it from the
 * [pl.damiankaplon.splitit.project.SettlementEvent] it publishes.
 */
class SettlementEndpointsIntegrationTest : RollbackIntegrationTest() {
    private fun projectWith(vararg userIds: String): Project = testData.createProject(userIds.first(), *userIds.drop(1).toTypedArray())

    private fun aliceAndBob(): Project = projectWith("alice-id", "bob-id")

    private fun requestSettlement(
        project: Project,
        debtorId: String,
        body: SettlementRequest,
    ) = mockMvc.post("/projects/${project.id}/settlements") {
        with(asUser(debtorId))
        jsonBody(body)
    }

    private fun ResultActionsDsl.settlementId(): UUID = strictResponseBody<SettlementResponse>().id

    private fun resolve(
        settlementId: UUID,
        action: String,
        userId: String,
    ) = mockMvc.post("/settlements/$settlementId/$action") { with(asUser(userId)) }

    private fun pendingIds(
        project: Project,
        userId: String,
    ): List<UUID> =
        mockMvc
            .get("/projects/${project.id}/settlements") { with(asUser(userId)) }
            .andExpect { status { isOk() } }
            .strictResponseBody<List<SettlementResponse>>()
            .map { it.id }

    @Test
    fun `a settlement is pending until the creditor confirms it`() {
        val project = aliceAndBob()

        val requested =
            requestSettlement(project, "bob-id", SettlementRequest("alice-id", 4000))
                .andExpect { status { isCreated() } }
                .strictResponseBody<SettlementResponse>()
        assertThat(requested.amount).isEqualTo(4000)
        assertThat(requested.status).isEqualTo(Settlement.Status.PENDING)

        val confirmed =
            resolve(requested.id, "confirm", "alice-id")
                .andExpect { status { isOk() } }
                .strictResponseBody<SettlementResponse>()
        assertThat(confirmed.status).isEqualTo(Settlement.Status.CONFIRMED)
    }

    @Test
    fun `the creditor rejects and the debtor cancels a settlement`() {
        val project = aliceAndBob()

        val rejected =
            requestSettlement(project, "bob-id", SettlementRequest("alice-id", 4000)).settlementId()
        val rejectedResponse =
            resolve(rejected, "reject", "alice-id")
                .andExpect { status { isOk() } }
                .strictResponseBody<SettlementResponse>()
        assertThat(rejectedResponse.status).isEqualTo(Settlement.Status.REJECTED)
        val cancelled =
            requestSettlement(project, "bob-id", SettlementRequest("alice-id", 4000)).settlementId()
        val cancelledResponse =
            resolve(cancelled, "cancel", "bob-id")
                .andExpect { status { isOk() } }
                .strictResponseBody<SettlementResponse>()
        assertThat(cancelledResponse.status).isEqualTo(Settlement.Status.CANCELLED)
    }

    @Test
    fun `only both sides see the pending settlement`() {
        val project = aliceAndBob()
        testData.addMember(project, "settlement-dave-id", "dave")
        val id = requestSettlement(project, "bob-id", SettlementRequest("alice-id", 4000)).settlementId()
        // A pending settlement in another project of the same members is not listed
        val otherProject = aliceAndBob()
        requestSettlement(
            otherProject,
            "bob-id",
            SettlementRequest("alice-id", 4000),
        ).andExpect { status { isCreated() } }

        listOf("alice-id", "bob-id").forEach { user ->
            assertThat(pendingIds(project, user)).containsExactly(id)
        }
        assertThat(pendingIds(project, "settlement-dave-id")).isEmpty()
        resolve(id, "confirm", "alice-id")
        assertThat(pendingIds(project, "bob-id")).isEmpty()
    }

    @Test
    fun `only the creditor confirms or rejects and only the debtor cancels`() {
        val project = aliceAndBob()
        val id = requestSettlement(project, "bob-id", SettlementRequest("alice-id", 4000)).settlementId()

        // Settlements are looked up together with the party entitled to the action, so others don't find them
        resolve(id, "confirm", "bob-id").andExpect { status { isNotFound() } }
        resolve(id, "reject", "bob-id").andExpect { status { isNotFound() } }
        resolve(id, "cancel", "alice-id").andExpect { status { isNotFound() } }
    }

    @Test
    fun `invalid settlement requests are rejected`() {
        val project = aliceAndBob()

        // Only one request awaits confirmation at a time
        requestSettlement(
            project,
            "bob-id",
            SettlementRequest("alice-id", 4000),
        ).andExpect { status { isCreated() } }
        requestSettlement(
            project,
            "bob-id",
            SettlementRequest("alice-id", 4000),
        ).andExpect { status { isConflict() } }
        requestSettlement(project, "bob-id", SettlementRequest("alice-id", 0))
            .andExpect { status { isBadRequest() } }
        mockMvc
            .post("/projects/${project.id}/settlements") {
                with(asUser("bob-id"))
                rawJsonBody("""{"creditorId":"alice-id"}""")
            }.andExpect { status { isBadRequest() } }
    }

    @Test
    fun `a pending settlement blocks only another one between the same debtor and creditor`() {
        val project = projectWith("alice-id", "bob-id", "carol-id")

        requestSettlement(project, "bob-id", SettlementRequest("alice-id", 1000))
            .andExpect { status { isCreated() } }

        // Another debtor can pay the same creditor
        requestSettlement(project, "carol-id", SettlementRequest("alice-id", 1000))
            .andExpect { status { isCreated() } }
        // The same debtor can pay another creditor
        requestSettlement(project, "bob-id", SettlementRequest("carol-id", 1000))
            .andExpect { status { isCreated() } }
    }

    @Test
    fun `any member can pay any other member`() {
        val project = projectWith("alice-id", "bob-id", "carol-id")

        val id = requestSettlement(project, "bob-id", SettlementRequest("carol-id", 1000)).settlementId()

        resolve(id, "confirm", "carol-id").andExpect { status { isOk() } }
    }

    @Test
    fun `payments are only between members of the project`() {
        val project = aliceAndBob()

        requestSettlement(project, "bob-id", SettlementRequest("stranger-id", 1000))
            .andExpect { status { isBadRequest() } }
        requestSettlement(project, "stranger-id", SettlementRequest("alice-id", 1000))
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `non-members cannot see nor resolve settlements`() {
        val project = aliceAndBob()
        val id = requestSettlement(project, "bob-id", SettlementRequest("alice-id", 4000)).settlementId()

        assertThat(pendingIds(project, "stranger-id")).isEmpty()
        resolve(id, "confirm", "stranger-id").andExpect { status { isNotFound() } }
    }

    private fun confirmedHistory(
        project: Project,
        userId: String,
    ): List<ConfirmedSettlementResponse> =
        mockMvc
            .get("/projects/${project.id}/settlements/confirmed") { with(asUser(userId)) }
            .andExpect { status { isOk() } }
            .strictResponseBody<List<ConfirmedSettlementResponse>>()

    @Test
    fun `the settling history holds only the user's confirmed settlements, newest first`() {
        val project = projectWith("alice-id", "bob-id", "carol-id")
        val first = requestSettlement(project, "bob-id", SettlementRequest("alice-id", 1000)).settlementId()
        resolve(first, "confirm", "alice-id").andExpect { status { isOk() } }
        val second = requestSettlement(project, "alice-id", SettlementRequest("bob-id", 200)).settlementId()
        resolve(second, "confirm", "bob-id").andExpect { status { isOk() } }
        val rejected = requestSettlement(project, "bob-id", SettlementRequest("alice-id", 300)).settlementId()
        resolve(rejected, "reject", "alice-id").andExpect { status { isOk() } }
        requestSettlement(project, "alice-id", SettlementRequest("bob-id", 400)).andExpect { status { isCreated() } }
        val othersSettlement = requestSettlement(project, "carol-id", SettlementRequest("alice-id", 500)).settlementId()
        resolve(othersSettlement, "confirm", "alice-id").andExpect { status { isOk() } }

        val history = confirmedHistory(project, "bob-id")

        assertThat(history.map { it.id }).containsExactly(second, first)
        assertThat(history.first())
            .extracting({ it.debtorId }, { it.creditorId }, { it.amount })
            .containsExactly("alice-id", "bob-id", 200)
        assertThat(history.first().confirmedAt).isAfter(history.last().confirmedAt)
    }
}
