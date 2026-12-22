package pl.damiankaplon.splitit.balancing.internal

import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

/** `amount` is in the project currency's minor units. */
data class Debt(
    val debtorId: String,
    val creditorId: String,
    val amount: Long,
)

/**
 * `amount` is in the project currency's minor units: positive means the
 * group owes the user, negative means they owe the group.
 */
data class OwnBalance(
    val amount: Long,
)

@Component
class Debts(
    private val balances: BalanceRepository,
) {
    @Transactional(readOnly = true)
    fun of(
        projectId: UUID,
        userId: String,
    ): List<Debt> =
        balances
            .findTransfersByProjectIdAndUserId(projectId, userId)
            .map { Debt(it.from.value, it.to.value, it.amount) }
            .sortedByDescending { it.amount }
}
