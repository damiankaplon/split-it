package pl.damiankaplon.splitit.balancing.internal

import org.springframework.http.MediaType
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import java.time.Duration
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * Streams [stateOf] a subscriber to them as an [eventName] event: once when
 * they subscribe and again on every [publish]. Subscribers are kept in
 * memory, so this works for a single instance of the application only.
 */
class LiveProjectState(
    private val eventName: String,
    private val stateOf: (projectId: UUID, userId: String) -> Any,
) {
    private val projectSubscriptions = ConcurrentHashMap<UUID, MutableSet<Subscriber>>()

    private class Subscriber(
        val userId: String,
        val emitter: SseEmitter,
    )

    private fun Subscriber.sendStateOf(projectId: UUID) {
        this.send(sseEvent(name = eventName, obj = stateOf(projectId, this.userId)))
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
        synchronized(subscribers) { subscriber.sendStateOf(projectId) }
        return subscriber.emitter
    }

    /**
     * Sending under the project's lock and reading the state while holding it
     * means that, however publications race, the last one sent carries the
     * latest state.
     */
    fun publish(projectId: UUID) {
        val subscribers = projectSubscriptions[projectId] ?: return
        synchronized(subscribers) {
            subscribers.forEach { subscriber ->
                subscriber.sendStateOf(projectId)
            }
        }
    }

    /**
     * Lets proxies keep idle streams open, and drops subscribers that are
     * gone.
     */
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
