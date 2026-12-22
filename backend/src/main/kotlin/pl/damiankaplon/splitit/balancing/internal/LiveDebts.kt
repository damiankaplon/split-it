package pl.damiankaplon.splitit.balancing.internal

import org.springframework.scheduling.annotation.Async
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import java.util.UUID
import java.util.concurrent.TimeUnit

@Component
class LiveDebts(
    debts: Debts,
) {
    private val state = LiveProjectState("debts") { projectId, userId -> debts.of(projectId, userId) }

    fun subscribe(
        projectId: UUID,
        userId: String,
    ) = state.subscribe(projectId, userId)

    @Async
    fun publish(projectId: UUID) = state.publish(projectId)

    @Scheduled(fixedRate = 20, timeUnit = TimeUnit.SECONDS)
    fun keepAlive() = state.keepAlive()
}
