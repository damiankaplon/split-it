package pl.damiankaplon.splitit.project.core

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.test.web.servlet.get
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.project.internal.ProjectController.ProjectMemberResponse
import pl.damiankaplon.splitit.project.internal.ProjectController.ProjectResponse
import pl.damiankaplon.splitit.strictResponseBody

class ProjectMembersEndpointIntegrationTest : RollbackIntegrationTest() {
    @Test
    fun `project members endpoint returns the members stored in the repository`() {
        val project = testData.createProject("alice-id", ownerName = "alice")
        testData.addMember(project, "bob-id", "bob")

        val members =
            mockMvc
                .get("/projects/${project.id}") { with(asUser("bob-id")) }
                .andExpect { status { isOk() } }
                .strictResponseBody<Set<ProjectMemberResponse>>()

        assertThat(members).isEqualTo(setOf(ProjectMemberResponse("alice-id", "alice"), ProjectMemberResponse("bob-id", "bob")))
    }

    @Test
    fun `project members endpoint is forbidden for non-members`() {
        val project = testData.createProject("alice-id", ownerName = "alice")

        mockMvc
            .get("/projects/${project.id}") { with(asUser("stranger-id")) }
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `project details endpoint returns the project to a member`() {
        val project = testData.createProject("alice-id", name = "Trip", ownerName = "alice")
        testData.addMember(project, "bob-id", "bob")

        val details =
            mockMvc
                .get("/projects/${project.id}/details") { with(asUser("bob-id")) }
                .andExpect { status { isOk() } }
                .strictResponseBody<ProjectResponse>()

        assertThat(details.id).isEqualTo(project.id)
        assertThat(details.name).isEqualTo("Trip")
        assertThat(details.ownerId).isEqualTo("alice-id")
    }

    @Test
    fun `project details endpoint is forbidden for non-members`() {
        val project = testData.createProject("alice-id", ownerName = "alice")

        mockMvc
            .get("/projects/${project.id}/details") { with(asUser("stranger-id")) }
            .andExpect { status { isForbidden() } }
    }

    @Test
    fun `project list contains only projects the user is a member of`() {
        val joined = testData.createProject("alice-id", name = "Joined", ownerName = "alice")
        testData.createProject("alice-id", name = "Other", ownerName = "alice")
        testData.addMember(joined, "carol-id", "carol")

        val listed =
            mockMvc
                .get("/projects") { with(asUser("carol-id")) }
                .andExpect { status { isOk() } }
                .strictResponseBody<Set<ProjectResponse>>()

        assertThat(listed.map { it.id }).containsExactly(joined.id)
    }
}
