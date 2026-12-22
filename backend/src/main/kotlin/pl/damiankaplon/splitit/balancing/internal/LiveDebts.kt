package pl.damiankaplon.splitit.balancing.internal

import org.springframework.http.MediaType
import org.springframework.scheduling.annotation.Async
import org.springframework.scheduling.annotation.Scheduled
import org.springframework.stereotype.Component
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import java.time.Duration
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit

/**
 * Subscribers are kept in memory, so this works for a single instance of
 * the application only.
 */
@Component
class LiveDebts(
    private val debts: Debts,
    private val balances: BalanceRepository,
) {
    private val projectSubscriptions = ConcurrentHashMap<UUID, MutableSet<Subscriber>>()

    private class Subscriber(
        val userId: String,
        val emitter: SseEmitter,
    )

    private fun Subscriber.sendDebtsAndBalanceOf(projectId: UUID) {
        val debts: List<Debt> = this@LiveDebts.debts.of(projectId, this.userId)
        this.send(sseEvent(name = "debts", obj = debts))
        val balance = OwnBalance(balances.amountOf(projectId, this.userId))
        this.send(sseEvent(name = "balance", obj = balance))
    }

    private fun Subscriber.send(event: SseEmitter.SseEventBuilder) {
        try {
            this.emitter.send(event)
        } catch (e: Exception) {
            this.emitter.completeWithError(e)
        }
    }

    private fun sseEvent(
        name: String,
        obj: Any? = null,
        comment: String? = null,
    ) = SseEmitter
        .event()
        .apply {
            name(name)
            obj?.let { data(it, MediaType.APPLICATION_JSON) }
            comment?.let { comment(it) }
        }

    fun subscribe(
        projectId: UUID,
        userId: String,
    ): SseEmitter {
        val subscriber = Subscriber(userId, SseEmitter(CONNECTION_LIFETIME.toMillis()))
        val subscribers = projectSubscriptions.computeIfAbsent(projectId) { ConcurrentHashMap.newKeySet() }
        subscribers += subscriber
        subscriber.emitter.onCompletion { subscribers -= subscriber }
        subscriber.emitter.onError { subscribers -= subscriber }
        synchronized(subscribers) { subscriber.sendDebtsAndBalanceOf(projectId) }
        return subscriber.emitter
    }

    /**
     * Sending under the project's lock and reading the debts while holding it
     * means that, however publications race, the last one sent carries the
     * latest debts and balance.
     */
    @Async
    fun publish(projectId: UUID) {
        val subscribers = projectSubscriptions[projectId] ?: return
        synchronized(subscribers) {
            subscribers.forEach { subscriber ->
                subscriber.sendDebtsAndBalanceOf(projectId)
            }
        }
    }

    /**
     * Lets proxies keep idle streams open, and drops subscribers that are
     * gone.
     */
    @Scheduled(fixedRate = 20, timeUnit = TimeUnit.SECONDS)
    fun keepAlive() {
        projectSubscriptions.values.forEach { subscribers ->
            synchronized(subscribers) {
                subscribers.forEach { subscriber ->
                    subscriber.send(sseEvent(name = "keep-alive", comment = "keep-alive"))
                }
            }
        }
    }

    private companion object {
        /**
         * The client reconnects when the stream ends, which also gets it a fresh
         * token.
         */
        val CONNECTION_LIFETIME: Duration = Duration.ofMinutes(30)
    }
}
