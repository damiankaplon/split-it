package pl.damiankaplon.splitit.balancing.internal

import org.springframework.scheduling.annotation.Async
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import java.util.UUID
import java.util.concurrent.TimeUnit

/**
 * `amount` is in the project currency's minor units: positive means the
 * group owes the user, negative means they owe the group.
 */
data class OwnBalance(
    val amount: Long,
)

@Component
class LiveBalance(
    balances: BalanceRepository,
) {
    private val state =
        LiveProjectState("balance") { projectId, userId -> OwnBalance(balances.amountOf(projectId, userId)) }

    fun subscribe(
        projectId: UUID,
        userId: String,
    ) = state.subscribe(projectId, userId)

    @Async
    fun publish(projectId: UUID) = state.publish(projectId)

    @Scheduled(fixedRate = 20, timeUnit = TimeUnit.SECONDS)
    fun keepAlive() = state.keepAlive()
}
