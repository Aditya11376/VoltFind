package com.backend.voltfind;

import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webtestclient.autoconfigure.AutoConfigureWebTestClient;
import org.springframework.cloud.gateway.route.Route;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.reactive.server.WebTestClient;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@AutoConfigureWebTestClient
class VoltfindApplicationTests {

    private static HttpServer mockUpstreamServer;
    private static int mockPort;
    private static final AtomicReference<String> lastPath = new AtomicReference<>();
    private static final AtomicReference<String> lastSecretHeader = new AtomicReference<>();

    @DynamicPropertySource
    static void registerDynamicProperties(DynamicPropertyRegistry registry) throws IOException {
        mockUpstreamServer = HttpServer.create(new InetSocketAddress(0), 0);
        mockPort = mockUpstreamServer.getAddress().getPort();
        mockUpstreamServer.createContext("/", exchange -> {
            lastPath.set(exchange.getRequestURI().getPath());
            lastSecretHeader.set(exchange.getRequestHeaders().getFirst("X-Internal-Secret"));
            byte[] response = "{\"ok\":true}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, response.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(response);
            }
        });
        mockUpstreamServer.start();

        String baseUrl = "http://localhost:" + mockPort;
        registry.add("services.auth.url", () -> baseUrl);
        registry.add("services.auth.internal-secret", () -> "test-auth-secret");
        registry.add("services.stations.url", () -> baseUrl);
        registry.add("services.stations.internal-secret", () -> "test-stations-secret");
        registry.add("services.contact-us.url", () -> baseUrl);
        registry.add("services.contact-us.internal-secret", () -> "test-contact-secret");
        registry.add("services.chatbot.url", () -> baseUrl);
        registry.add("services.chatbot.internal-secret", () -> "test-chat-secret");
    }

    @AfterAll
    static void tearDown() {
        if (mockUpstreamServer != null) {
            mockUpstreamServer.stop(0);
        }
    }

    @Autowired
    private WebTestClient webTestClient;

    @Autowired
    private RouteLocator routeLocator;

    @Test
    void contextLoadsAndAllRoutesRegistered() {
        List<String> routeIds = routeLocator.getRoutes()
                .map(Route::getId)
                .collectList()
                .block();

        assertThat(routeIds).containsExactlyInAnyOrder(
                "auth-service",
                "stations-service",
                "contact-us-service",
                "chatbot-service"
        );
    }

    @Test
    void healthEndpointReturnsUp() {
        webTestClient.get()
                .uri("/api/health")
                .exchange()
                .expectStatus().isOk()
                .expectBody()
                .jsonPath("$.status").isEqualTo("UP")
                .jsonPath("$.service").isEqualTo("voltfind-api-gateway")
                .jsonPath("$.port").isEqualTo(8080);
    }

    @Test
    void corsPreflightAllowsFrontendOrigin() {
        webTestClient.options()
                .uri("/api/stations/nearby")
                .header("Origin", "http://localhost:5173")
                .header("Access-Control-Request-Method", "POST")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals("Access-Control-Allow-Origin", "http://localhost:5173")
                .expectHeader().valueEquals("Access-Control-Allow-Credentials", "true");
    }

    @Test
    void authRouteStripsApiPrefixAndForwards() {
        webTestClient.post()
                .uri("/api/auth/login")
                .exchange()
                .expectStatus().isOk()
                .expectBody().jsonPath("$.ok").isEqualTo(true);

        assertThat(lastPath.get()).isEqualTo("/auth/login");
        assertThat(lastSecretHeader.get()).isEqualTo("test-auth-secret");
    }

    @Test
    void stationsRoutePreservesPathAndInjectsSecret() {
        webTestClient.get()
                .uri("/api/stations/nearby")
                .exchange()
                .expectStatus().isOk()
                .expectBody().jsonPath("$.ok").isEqualTo(true);

        assertThat(lastPath.get()).isEqualTo("/api/stations/nearby");
        assertThat(lastSecretHeader.get()).isEqualTo("test-stations-secret");
    }

    @Test
    void unknownRouteReturnsFormattedJsonError() {
        webTestClient.get()
                .uri("/unknown/route")
                .exchange()
                .expectStatus().isNotFound()
                .expectBody()
                .jsonPath("$.status").isEqualTo(404)
                .jsonPath("$.error").isEqualTo("Not Found")
                .jsonPath("$.path").isEqualTo("/unknown/route");
    }
}
