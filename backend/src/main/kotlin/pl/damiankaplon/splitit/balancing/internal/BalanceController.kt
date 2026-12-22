package pl.damiankaplon.splitit.balancing.internal

import org.springframework.http.MediaType
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter
import pl.damiankaplon.splitit.subjectOrThrow
import java.util.UUID

@RestController
@RequestMapping("/projects/{projectId}")
class BalanceController(
    private val debts: Debts,
    private val liveDebts: LiveDebts,
    private val liveBalance: LiveBalance,
) {
    @GetMapping("/debts")
    fun listDebts(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): List<Debt> = debts.of(projectId, jwt.subjectOrThrow())

    @GetMapping("/debts/live", produces = [MediaType.TEXT_EVENT_STREAM_VALUE])
    fun liveDebts(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): SseEmitter = liveDebts.subscribe(projectId, jwt.subjectOrThrow())

    @GetMapping("/balance/live", produces = [MediaType.TEXT_EVENT_STREAM_VALUE])
    fun liveBalance(
        @PathVariable projectId: UUID,
        @AuthenticationPrincipal jwt: Jwt,
    ): SseEmitter = liveBalance.subscribe(projectId, jwt.subjectOrThrow())
}
