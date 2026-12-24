package pl.damiankaplon.splitit.project.internal.expense

import jakarta.validation.Valid
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Positive
import jakarta.validation.constraints.Size
import org.springframework.data.domain.PageRequest
import org.springframework.data.jpa.domain.Specification
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.server.ResponseStatusException
import pl.damiankaplon.splitit.kernel.UserId
import pl.damiankaplon.splitit.project.internal.ProjectRepository
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications.createdBy
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications.dateFrom
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications.dateTo
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications.hasTag
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications.inProject
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications.listedBefore
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications.titleContains
import pl.damiankaplon.splitit.subjectOrThrow
import java.time.Instant
import java.time.ZonedDateTime
import java.util.UUID

@RestController
@RequestMapping("/projects/{projectId}")
class ExpenseController(
    private val expenses: ExpenseRepository,
    private val tags: ExpenseTagRepository,
    private val projects: ProjectRepository,
    private val expenseService: ExpenseService,
) {
    data class ExpenseRequest(
        @field:NotBlank val title: String,
        val date: Instant,
        @field:Positive val amount: Int,
        val tag: String? = null,
    )

    data class ExpenseResponse(
        val id: UUID,
        val projectId: UUID,
        val title: String,
        val date: Instant,
        val amount: Int,
        val tag: String?,
        val tagColor: String?,
        val createdBy: String,
        val shares: List<Share>,
    ) {
        data class Share(
            val userId: String,
            val amount: Int,
        )
    }

    @PostMapping("/expenses")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    fun create(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: ExpenseRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ExpenseResponse {
        val userId = requireMember(projectId, jwt)
        return expenseService.create(projectId, userId, request.toDetails()).toResponse()
    }

    data class ExpensePage(
        val items: List<ExpenseResponse>,
        val page: Int,
        val size: Int,
        val totalElements: Long,
        val totalPages: Int,
        val hasNext: Boolean,
    )

    @GetMapping("/expenses")
    @Transactional(readOnly = true)
    fun list(
        @PathVariable projectId: UUID,
        @RequestParam(defaultValue = "0") page: Int,
        @RequestParam(defaultValue = "$DEFAULT_PAGE_SIZE") size: Int,
        @RequestParam(required = false) tag: String?,
        @RequestParam(required = false) title: String?,
        @RequestParam(required = false) createdBy: String?,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) from: ZonedDateTime?,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) to: ZonedDateTime?,
        @AuthenticationPrincipal jwt: Jwt,
    ): ExpensePage {
        requireMember(projectId, jwt)
        if (page < 0) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "page must not be negative")
        requireValidPageSize(size)
        val spec = filterSpec(projectId, tag, title, createdBy, from, to)
        val pageRequest = PageRequest.of(page, size, ExpenseSpecifications.NEWEST_FIRST)
        val result = expenses.findAll(spec, pageRequest)
        val tagColors = tagColors(projectId)
        return ExpensePage(
            items = result.content.map { it.toResponse(it.tagName?.let(tagColors::get)) },
            page = result.number,
            size = result.size,
            totalElements = result.totalElements,
            totalPages = result.totalPages,
            hasNext = result.hasNext(),
        )
    }

    data class ExpensePagePosition(
        val page: Int,
    )

    /**
     * The page of the unfiltered [list] holding the expense, for the given
     * page [size].
     */
    @GetMapping("/expenses/page")
    @Transactional(readOnly = true)
    fun locatePage(
        @PathVariable projectId: UUID,
        @RequestParam expenseId: UUID,
        @RequestParam(defaultValue = "$DEFAULT_PAGE_SIZE") size: Int,
        @AuthenticationPrincipal jwt: Jwt,
    ): ExpensePagePosition {
        requireMember(projectId, jwt)
        requireValidPageSize(size)
        val expense = expenses.findByIdAndProjectIdOrThrow(expenseId, projectId)
        val listedBefore =
            expenses.count(
                inProject(projectId).and(listedBefore(expense)),
            )
        return ExpensePagePosition((listedBefore / size).toInt())
    }

    private fun requireValidPageSize(size: Int) {
        if (size !in 1..MAX_PAGE_SIZE) {
            throw ResponseStatusException(HttpStatus.BAD_REQUEST, "size must be between 1 and $MAX_PAGE_SIZE")
        }
    }

    data class ExpenseTotal(
        val total: Long,
    )

    private fun filterSpec(
        projectId: UUID,
        tag: String?,
        title: String?,
        createdBy: String?,
        from: ZonedDateTime?,
        to: ZonedDateTime?,
    ): Specification<Expense> =
        listOfNotNull(
            inProject(projectId),
            tag?.trim()?.takeIf { it.isNotEmpty() }?.let(::hasTag),
            title?.trim()?.takeIf { it.isNotEmpty() }?.let(::titleContains),
            createdBy?.trim()?.takeIf { it.isNotEmpty() }?.let(::createdBy),
            from?.toInstant()?.let(::dateFrom),
            to?.toInstant()?.let(::dateTo),
        ).fold(Specification.unrestricted()) { acc, next -> acc.and(next) }

    /**
     * Sum of the project's expenses matching the same optional filters as the
     * list, in minor units; a Long since the sum can exceed an Int.
     */
    @GetMapping("/expenses/total")
    @Transactional(readOnly = true)
    fun total(
        @PathVariable projectId: UUID,
        @RequestParam(required = false) tag: String?,
        @RequestParam(required = false) title: String?,
        @RequestParam(required = false) createdBy: String?,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) from: ZonedDateTime?,
        @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) to: ZonedDateTime?,
        @AuthenticationPrincipal jwt: Jwt,
    ): ExpenseTotal {
        requireMember(projectId, jwt)
        val spec = filterSpec(projectId, tag, title, createdBy, from, to)
        return ExpenseTotal(expenses.findAll(spec).sumOf { it.data.amount.toLong() })
    }

    /**
     * Sums of the project's expenses per tag between [from] and [to], both
     * instants inclusive; largest first.
     */
    @GetMapping("/expenses/totals-by-tag")
    @Transactional(readOnly = true)
    fun totalsByTag(
        @PathVariable projectId: UUID,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) from: ZonedDateTime,
        @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) to: ZonedDateTime,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<TagTotal> {
        requireMember(projectId, jwt)
        if (from.toInstant().isAfter(to.toInstant())) {
            throw ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "from must not be after to",
            )
        }
        return expenses
            .sumAmountByTag(projectId, from.toInstant(), to.toInstant())
            .sortedWith(compareByDescending<TagTotal> { it.total }.thenBy(nullsLast(String.CASE_INSENSITIVE_ORDER)) { it.tag })
    }

    @GetMapping("/expenses/{expenseId}")
    @Transactional(readOnly = true)
    fun get(
        @PathVariable projectId: UUID,
        @PathVariable expenseId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): ExpenseResponse {
        requireMember(projectId, jwt)
        return expenses.findByIdAndProjectIdOrThrow(expenseId, projectId).toResponse()
    }

    @PutMapping("/expenses/{expenseId}")
    @Transactional
    fun update(
        @PathVariable projectId: UUID,
        @PathVariable expenseId: UUID,
        @Valid @RequestBody request: ExpenseRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): ExpenseResponse {
        requireMember(projectId, jwt)
        return expenseService.update(projectId, expenseId, request.toDetails()).toResponse()
    }

    @DeleteMapping("/expenses/{expenseId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun delete(
        @PathVariable projectId: UUID,
        @PathVariable expenseId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        val userId = requireMember(projectId, jwt)
        requireCreatorOrProjectOwner(userId, expenses.findByIdAndProjectIdOrThrow(expenseId, projectId))
        expenseService.delete(projectId, expenseId)
    }

    private fun requireCreatorOrProjectOwner(
        userId: UserId,
        expense: Expense,
    ) {
        val isCreator = expense.createdBy == userId.value
        val isProjectOwner = projects.findByIdOrThrow(expense.projectId).ownerId == userId.value
        if (!isCreator && !isProjectOwner) {
            throw ResponseStatusException(
                HttpStatus.FORBIDDEN,
                "Only the creator of expense=${expense.id} or the project owner can delete it",
            )
        }
    }

    /** Tags already used in the project, for the tag drop-down. */
    @GetMapping("/tags")
    @Transactional(readOnly = true)
    fun listTags(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<String> {
        requireMember(projectId, jwt)
        return tags.findByIdProjectIdOrderByIdNameAsc(projectId).map(ExpenseTag::name)
    }

    data class TagSuggestionsRequest(
        @field:Size(max = MAX_SUGGESTED_TITLES) val titles: List<String>,
    )

    data class SuggestedTag(
        val name: String,
        val color: String,
    )

    data class TagSuggestion(
        val title: String,
        val tag: SuggestedTag?,
    )

    @PostMapping("/tags/suggestions")
    @Transactional(readOnly = true)
    fun suggestTags(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: TagSuggestionsRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<TagSuggestion> {
        requireMember(projectId, jwt)
        val tagColors = tagColors(projectId)
        return request.titles.map { title ->
            val tagName = expenses.suggestTagName(projectId, title)
            TagSuggestion(title, tagName?.let { SuggestedTag(it, tagColors.getValue(it)) })
        }
    }

    data class MergeTagsRequest(
        @field:NotBlank val from: String,
        @field:NotBlank val to: String,
    )

    /**
     * Moves all expenses tagged [MergeTagsRequest.from] to the tag
     * [MergeTagsRequest.to]; the former tag is removed. Personal expenses are
     * not affected.
     */
    @PostMapping("/tags/merge")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    fun mergeTags(
        @PathVariable projectId: UUID,
        @Valid @RequestBody request: MergeTagsRequest,
        @AuthenticationPrincipal jwt: Jwt,
    ) {
        requireMember(projectId, jwt)
        expenseService.mergeTags(projectId, request.from, request.to)
    }

    private fun requireMember(
        projectId: UUID,
        jwt: Jwt,
    ): UserId {
        val userId = jwt.subjectOrThrow()
        if (!projects.existsByIdAndMemberUserId(projectId, userId)) {
            throw ResponseStatusException(HttpStatus.FORBIDDEN, "Not project=$projectId member")
        }
        return UserId(userId)
    }

    private fun ExpenseRequest.toDetails() = ExpenseService.ExpenseDetails(title, date, amount, tag)

    private fun Expense.toResponse(
        tagColor: String? =
            tagName?.let {
                tags.findById(ProjectTagId(projectId, it)).orElse(null)?.color
            },
    ) = ExpenseResponse(
        id,
        projectId,
        data.title,
        data.date,
        data.amount,
        tagName,
        tagColor,
        createdBy,
        splits.map { ExpenseResponse.Share(it.userId.value, it.amount) },
    )

    /** Colors of the project's tags by name. */
    private fun tagColors(projectId: UUID): Map<String, String> =
        tags.findByIdProjectIdOrderByIdNameAsc(projectId).associate { it.name to it.color }

    companion object {
        const val DEFAULT_PAGE_SIZE = 20
        const val MAX_PAGE_SIZE = 100
        const val MAX_SUGGESTED_TITLES = 100
    }
}
