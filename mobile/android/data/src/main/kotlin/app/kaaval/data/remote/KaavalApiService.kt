package app.kaaval.data.remote

import okhttp3.OkHttpClient
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.POST
import java.util.concurrent.TimeUnit

data class HealthDto(val status: String, val database: String)
data class MessageReqDto(val message: String, val sender: String = "", val is_demo: Boolean = false)
data class UrlReqDto(val url: String, val is_demo: Boolean = false)
data class PayloadReqDto(val payload: String, val is_demo: Boolean = false)

data class AnalysisDto(
    val risk_score: Int,
    val risk_tier: String?,
    val summary_en: String,
    val summary_ta: String,
    val summary_tanglish: String?,
    val recommendation_en: String,
    val recommendation_ta: String,
    val recommendation_tanglish: String?
)

data class FingerprintDto(val fingerprint_hash: String, val category: String)
data class ThreatsDto(val fingerprints: List<FingerprintDto>)

interface KaavalApiService {
    @GET("/api/health")
    suspend fun health(): HealthDto

    @POST("/api/analyze/message")
    suspend fun analyzeMessage(@Body body: MessageReqDto): AnalysisDto

    @POST("/api/analyze/url")
    suspend fun analyzeUrl(@Body body: UrlReqDto): AnalysisDto

    @POST("/api/analyze/vpa")
    suspend fun analyzeVpa(@Body body: PayloadReqDto): AnalysisDto

    @POST("/api/analyze/qr")
    suspend fun analyzeQr(@Body body: PayloadReqDto): AnalysisDto

    @GET("/api/threats")
    suspend fun threats(): ThreatsDto
}

object KaavalNetworkClient {
    fun create(baseUrl: String): KaavalApiService {
        val okHttp = OkHttpClient.Builder()
            .connectTimeout(6, TimeUnit.SECONDS)
            .readTimeout(10, TimeUnit.SECONDS)
            .writeTimeout(10, TimeUnit.SECONDS)
            .build()
        return Retrofit.Builder()
            .baseUrl(baseUrl)
            .client(okHttp)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(KaavalApiService::class.java)
    }
}
