package pl.damiankaplon.splitit.balancing.internal

import org.springframework.boot.test.context.TestComponent
import org.springframework.http.MediaType
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import java.util.UUID

@TestComponent
@RestController
class LiveDebtsTestController(
    private val liveDebts: LiveDebts,
) {
    @GetMapping("/test/live-debts/{projectId}/{userId}", produces = [MediaType.TEXT_EVENT_STREAM_VALUE])
    fun subscribe(
        @PathVariable projectId: UUID,
        @PathVariable userId: String,
    ): SseEmitter = liveDebts.subscribe(projectId, userId)
}
