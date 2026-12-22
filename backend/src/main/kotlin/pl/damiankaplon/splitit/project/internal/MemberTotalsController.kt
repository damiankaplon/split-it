package pl.damiankaplon.splitit.project.internal

import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.server.ResponseStatusException
import pl.damiankaplon.splitit.project.internal.expense.ExpenseRepository
import pl.damiankaplon.splitit.project.internal.expense.ExpenseSpecifications
import pl.damiankaplon.splitit.project.internal.settlement.Settlement
import pl.damiankaplon.splitit.project.internal.settlement.SettlementRepository
import pl.damiankaplon.splitit.project.internal.settlement.SettlementSpecifications
import pl.damiankaplon.splitit.subjectOrThrow
import java.util.UUID

@RestController
class MemberTotalsController(
    private val projects: ProjectRepository,
    private val expenses: ExpenseRepository,
    private val settlements: SettlementRepository,
) {
    /** Amounts in minor units; a positive [balance] is owed to the member. */
    data class MemberTotalsResponse(
        val memberId: String,
        val sharesTotal: Long,
        val coveredTotal: Long,
        val balance: Long,
    )

    @GetMapping("/projects/{projectId}/members/totals")
    @Transactional(readOnly = true)
    fun list(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<MemberTotalsResponse> {
        val project = projects.findByIdOrThrow(projectId)
        if (!project.hasMember(jwt.subjectOrThrow())) {
            throw ResponseStatusException(HttpStatus.FORBIDDEN, "Not project=$projectId member")
        }
        val projectExpenses = expenses.findAll(ExpenseSpecifications.inProject(projectId))
        val confirmedSettlements =
            settlements.findAll(
                SettlementSpecifications
                    .inProject(projectId)
                    .and(SettlementSpecifications.hasStatus(Settlement.Status.CONFIRMED)),
            )
        val coveredByMember = projectExpenses.sumPerMember({ it.createdBy }, { it.data.amount })
        val sharesByMember = projectExpenses.flatMap { it.splits }.sumPerMember({ it.userId.value }, { it.amount })
        val settledPaidByMember = confirmedSettlements.sumPerMember({ it.debtor.value }, { it.amount })
        val settledReceivedByMember = confirmedSettlements.sumPerMember({ it.creditor.value }, { it.amount })

        return project.members.map { member ->
            val covered = coveredByMember[member.userId] ?: 0
            val shares = sharesByMember[member.userId] ?: 0
            val settledPaid = settledPaidByMember[member.userId] ?: 0
            val settledReceived = settledReceivedByMember[member.userId] ?: 0
            MemberTotalsResponse(
                memberId = member.userId,
                sharesTotal = shares,
                coveredTotal = covered,
                balance = covered - shares + settledPaid - settledReceived,
            )
        }
    }

    private fun <T> List<T>.sumPerMember(
        memberId: (T) -> String,
        amount: (T) -> Int,
    ): Map<String, Long> = groupingBy(memberId).fold(0L) { sum, item -> sum + amount(item) }
}
