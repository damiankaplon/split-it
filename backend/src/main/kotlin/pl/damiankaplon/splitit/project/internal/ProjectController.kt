package pl.damiankaplon.splitit.project.internal

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import org.springframework.context.ApplicationEventPublisher
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.server.ResponseStatusException
import pl.damiankaplon.splitit.kernel.IsoCurrency
import pl.damiankaplon.splitit.project.ProjectEvent
import pl.damiankaplon.splitit.project.internal.policy.SplitPolicyType
import pl.damiankaplon.splitit.subjectOrThrow
import pl.damiankaplon.splitit.usernameOrThrow
import java.util.Currency
import java.util.UUID

@RestController
class ProjectController(
    private val projects: ProjectRepository,
    private val events: ApplicationEventPublisher,
) {
    data class CreateProjectRequest(
        @field:NotBlank val name: String,
        @field:NotBlank @field:IsoCurrency val currency: String,
        val splitPolicy: SplitPolicyType = SplitPolicyType.EQUAL_SHARE,
    ) {
        val currencyCode: Currency by lazy { Currency.getInstance(currency.trim().uppercase()) }
    }

    data class CurrencyResponse(
        val code: String,
        val minorUnits: Int,
    )

    data class ProjectResponse(
        val id: UUID,
        val name: String,
        val ownerId: String,
        val currency: CurrencyResponse,
        val splitPolicy: SplitPolicyType,
    )

    data class ProjectMemberResponse(
        val memberId: String,
        val name: String,
    )

    data class TransferOwnershipRequest(
        @field:NotBlank val memberId: String,
    )

    @PutMapping("/projects/{projectId}/owner")
    @Transactional
    fun transferOwnership(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: TransferOwnershipRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse {
        val project = projects.findByIdOrThrow(projectId)
        if (project.ownerId != jwt.subjectOrThrow()) {
            throw ResponseStatusException(HttpStatus.FORBIDDEN, "Not project=$projectId owner")
        }
        if (!project.hasMember(request.memberId)) {
            throw ResponseStatusException(HttpStatus.BAD_REQUEST, "${request.memberId} is not project=$projectId member")
        }
        project.transferOwnershipTo(request.memberId)
        return project.toResponse()
    }

    @PostMapping("/projects")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun create(
        @Valid @RequestBody request: CreateProjectRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse {
        val owner = ProjectMember(userId = jwt.subjectOrThrow(), username = jwt.usernameOrThrow())
        val project =
            Project(
                owner = owner,
                name = request.name,
                currency = request.currencyCode,
                splitPolicy = request.splitPolicy,
            )
        projects.save(project)
        events.publishEvent(ProjectEvent.ProjectCreated(project.id, owner.userId))
        return project.toResponse()
    }

    @GetMapping("/projects")
    @Transactional(readOnly = true)
    fun list(
        @AuthenticationPrincipal jwt: Jwt,
    ): Set<ProjectResponse> =
        projects
            .findByMemberUserId(jwt.subjectOrThrow())
            .mapTo(linkedSetOf()) { it.toResponse() }

    @GetMapping("/projects/{projectId}/details")
    @Transactional(readOnly = true)
    fun get(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ProjectResponse {
        val project = projects.findByIdOrThrow(projectId)
        if (project.hasMember(jwt.subjectOrThrow())) return project.toResponse()
        throw ResponseStatusException(HttpStatus.FORBIDDEN, "Not project=${project.id} member")
    }

    @GetMapping("/projects/{projectId}")
    @Transactional(readOnly = true)
    fun listMembers(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): Set<ProjectMemberResponse> {
        val project = projects.findByIdOrThrow(projectId)
        if (project.hasMember(jwt.subjectOrThrow())) {
            return project.members.mapTo(linkedSetOf()) { ProjectMemberResponse(it.userId, it.username) }
        }
        throw ResponseStatusException(HttpStatus.FORBIDDEN, "Not project=${project.id} member")
    }

    private fun Project.toResponse() =
        ProjectResponse(
            id = id,
            name = name,
            ownerId = ownerId,
            currency = CurrencyResponse(currency.currencyCode, currency.defaultFractionDigits),
            splitPolicy = splitPolicy,
        )
}
