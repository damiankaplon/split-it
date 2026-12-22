package pl.damiankaplon.splitit.project.core

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import org.springframework.test.web.servlet.put
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.jsonBody
import pl.damiankaplon.splitit.project.internal.Project
import pl.damiankaplon.splitit.project.internal.ProjectController.ProjectResponse
import pl.damiankaplon.splitit.project.internal.ProjectController.TransferOwnershipRequest
import pl.damiankaplon.splitit.strictResponseBody

class OwnershipTransferEndpointIntegrationTest : RollbackIntegrationTest() {
    private fun transferOwnership(
        project: Project,
        userId: String,
        newOwnerId: String,
    ) = mockMvc.put("/projects/${project.id}/owner") {
        with(asUser(userId))
        jsonBody(TransferOwnershipRequest(newOwnerId))
    }

    private fun ownerOf(project: Project): String =
        mockMvc
            .get("/projects/${project.id}/details") { with(asUser("alice-id")) }
            .andExpect { status { isOk() } }
            .strictResponseBody<ProjectResponse>()
            .ownerId

    @Test
    fun `the owner hands the project over to another member, who then is the only one to invite`() {
        val project = testData.createProject("alice-id", "bob-id")

        val transferred =
            transferOwnership(project, "alice-id", "bob-id")
                .andExpect { status { isOk() } }
                .strictResponseBody<ProjectResponse>()

        assertThat(transferred.ownerId).isEqualTo("bob-id")
        assertThat(ownerOf(project)).isEqualTo("bob-id")
        mockMvc.post("/projects/${project.id}/invitations") { with(asUser("bob-id")) }.andExpect { status { isCreated() } }
        mockMvc
            .post("/projects/${project.id}/invitations") { with(asUser("alice-id")) }
            .andExpect { status { isPreconditionFailed() } }
    }

    @Test
    fun `only the owner transfers ownership`() {
        val project = testData.createProject("alice-id", "bob-id")

        transferOwnership(project, "bob-id", "bob-id").andExpect { status { isForbidden() } }
        transferOwnership(project, "stranger-id", "stranger-id").andExpect { status { isForbidden() } }
        assertThat(ownerOf(project)).isEqualTo("alice-id")
    }

    @Test
    fun `ownership goes only to a member`() {
        val project = testData.createProject("alice-id", "bob-id")

        transferOwnership(project, "alice-id", "stranger-id").andExpect { status { isBadRequest() } }
        assertThat(ownerOf(project)).isEqualTo("alice-id")
    }
}
