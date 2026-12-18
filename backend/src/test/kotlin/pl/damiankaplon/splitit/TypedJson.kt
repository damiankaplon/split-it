package pl.damiankaplon.splitit

import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockHttpServletRequestDsl
import org.springframework.test.web.servlet.ResultActionsDsl
import tools.jackson.databind.DeserializationFeature
import tools.jackson.databind.json.JsonMapper
import tools.jackson.module.kotlin.KotlinModule
import tools.jackson.module.kotlin.jacksonTypeRef

@PublishedApi
internal val strictJsonMapper: JsonMapper =
    JsonMapper
        .builder()
        .addModule(KotlinModule.Builder().build())
        .enable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .build()

inline fun <reified T : Any> ResultActionsDsl.strictResponseBody(): T =
    strictJsonMapper.readValue(andReturn().response.contentAsString, jacksonTypeRef<T>())

fun MockHttpServletRequestDsl.jsonBody(request: Any) = rawJsonBody(strictJsonMapper.writeValueAsString(request))

fun MockHttpServletRequestDsl.rawJsonBody(json: String) {
    contentType = MediaType.APPLICATION_JSON
    content = json
}
