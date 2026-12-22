package pl.damiankaplon.splitit.project.core

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.project.internal.MemberTotalsController.MemberTotalsResponse
import pl.damiankaplon.splitit.project.internal.Project
import pl.damiankaplon.splitit.strictResponseBody

class MemberTotalsEndpointIntegrationTest : RollbackIntegrationTest() {
    private fun totals(
        project: Project,
        userId: String,
    ): List<MemberTotalsResponse> =
        mockMvc
            .get("/projects/${project.id}/members/totals") { with(asUser(userId)) }
            .andExpect { status { isOk() } }
            .strictResponseBody<List<MemberTotalsResponse>>()

    @Test
    fun `every member gets their shares and what they covered`() {
        val project = testData.createProject("alice-id", "bob-id", "carol-id")
        testData.createExpense(project, "alice-id", amount = 900)
        testData.createExpense(project, "bob-id", amount = 300)

        assertThat(totals(project, "carol-id")).containsExactlyInAnyOrder(
            MemberTotalsResponse("alice-id", sharesTotal = 400, coveredTotal = 900),
            MemberTotalsResponse("bob-id", sharesTotal = 400, coveredTotal = 300),
            MemberTotalsResponse("carol-id", sharesTotal = 400, coveredTotal = 0),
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
