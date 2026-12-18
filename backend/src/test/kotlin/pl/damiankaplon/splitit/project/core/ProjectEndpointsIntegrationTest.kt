package pl.damiankaplon.splitit.project.core

import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.post
import pl.damiankaplon.splitit.RollbackIntegrationTest
import pl.damiankaplon.splitit.jsonBody
import pl.damiankaplon.splitit.project.internal.ProjectController.CreateProjectRequest
import pl.damiankaplon.splitit.project.internal.ProjectController.CurrencyResponse
import pl.damiankaplon.splitit.project.internal.ProjectController.ProjectResponse
import pl.damiankaplon.splitit.project.internal.ProjectRepository
import pl.damiankaplon.splitit.project.internal.policy.SplitPolicyType
import pl.damiankaplon.splitit.rawJsonBody
import pl.damiankaplon.splitit.strictResponseBody
import java.util.UUID

class ProjectEndpointsIntegrationTest
    @Autowired
    constructor(
        private val projects: ProjectRepository,
    ) : RollbackIntegrationTest() {
        private fun asAlice(id: String) = asUser(id, "alice")

        @Test
        fun `creating a project requires authentication`() {
            mockMvc
                .post("/projects") {
                    jsonBody(CreateProjectRequest("Trip to Rome", "EUR"))
                }.andExpect { status { isUnauthorized() } }
        }

        @Test
        fun `creator becomes the owner and a member of the new project`() {
            val userId = UUID.randomUUID().toString()
            val created =
                mockMvc
                    .post("/projects") {
                        with(asAlice(userId))
                        jsonBody(CreateProjectRequest("Trip to Rome", "EUR"))
                    }.andExpect { status { isCreated() } }
                    .strictResponseBody<ProjectResponse>()

            assertThat(created.name).isEqualTo("Trip to Rome")
            assertThat(created.ownerId).isEqualTo(userId)
            val members = projects.findByIdOrThrow(created.id).members
            assertThat(members).hasSize(1)
            assertThat(members.single().userId).isEqualTo(userId)
            assertThat(members.single().username).isEqualTo("alice")
        }

        @Test
        fun `project carries its currency code and minor units`() {
            val userId = UUID.randomUUID().toString()
            val created =
                mockMvc
                    .post("/projects") {
                        with(asAlice(userId))
                        jsonBody(CreateProjectRequest("Zakopane", "pln"))
                    }.andExpect { status { isCreated() } }
                    .strictResponseBody<ProjectResponse>()
            val listed =
                mockMvc
                    .get("/projects") { with(asAlice(userId)) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<Set<ProjectResponse>>()

            assertThat(created.currency).isEqualTo(CurrencyResponse("PLN", 2))
            assertThat(listed).isEqualTo(setOf(created))
        }

        @Test
        fun `minor units follow the currency`() {
            val created =
                mockMvc
                    .post("/projects") {
                        with(asAlice(UUID.randomUUID().toString()))
                        jsonBody(CreateProjectRequest("Tokyo", "JPY"))
                    }.andExpect { status { isCreated() } }
                    .strictResponseBody<ProjectResponse>()

            assertThat(created.currency).isEqualTo(CurrencyResponse("JPY", 0))
        }

        @Test
        fun `split policy defaults to equal share`() {
            val userId = UUID.randomUUID().toString()
            val created =
                mockMvc
                    .post("/projects") {
                        with(asAlice(userId))
                        jsonBody(CreateProjectRequest("Zakopane", "PLN"))
                    }.andExpect { status { isCreated() } }
                    .strictResponseBody<ProjectResponse>()
            val listed =
                mockMvc
                    .get("/projects") { with(asAlice(userId)) }
                    .andExpect { status { isOk() } }
                    .strictResponseBody<Set<ProjectResponse>>()

            assertThat(created.splitPolicy).isEqualTo(SplitPolicyType.EQUAL_SHARE)
            assertThat(listed.single().splitPolicy).isEqualTo(SplitPolicyType.EQUAL_SHARE)
        }

        @Test
        fun `split policy can be chosen from the available ones`() {
            val created =
                mockMvc
                    .post("/projects") {
                        with(asAlice(UUID.randomUUID().toString()))
                        jsonBody(CreateProjectRequest("Zakopane", "PLN", SplitPolicyType.EQUAL_SHARE))
                    }.andExpect { status { isCreated() } }
                    .strictResponseBody<ProjectResponse>()
            assertThat(created.splitPolicy).isEqualTo(SplitPolicyType.EQUAL_SHARE)

            mockMvc
                .post("/projects") {
                    with(asAlice(UUID.randomUUID().toString()))
                    rawJsonBody("""{"name":"Zakopane","currency":"PLN","splitPolicy":"WHOEVER_PAYS"}""")
                }.andExpect { status { isBadRequest() } }
        }

        @Test
        fun `creating a project requires a known currency`() {
            // XAU (gold) is a valid ISO code but has no minor units, so amounts couldn't be stored
            for (body in listOf(
                """{"name":"Trip"}""",
                """{"name":"Trip","currency":"ABC"}""",
                """{"name":"Trip","currency":"XAU"}""",
            )) {
                mockMvc
                    .post("/projects") {
                        with(asAlice(UUID.randomUUID().toString()))
                        rawJsonBody(body)
                    }.andExpect { status { isBadRequest() } }
            }
        }
    }
