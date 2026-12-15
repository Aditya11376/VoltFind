package com.backend.voltfind.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.cloud.gateway.route.builder.GatewayFilterSpec;
import org.springframework.cloud.gateway.route.builder.RouteLocatorBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.util.StringUtils;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

import java.net.InetSocketAddress;
import java.net.URI;
import java.util.Arrays;
import java.util.List;

@Configuration
public class WebConfig {

    @Value("${app.cors.allowed-origins:http://localhost:5173,http://localhost:4173,https://*.vercel.app,https://*.netlify.app}")
    private String allowedOriginsRaw;

    @Value("${services.auth.url:http://localhost:8079}")
    private String authServiceUrl;

    @Value("${services.auth.internal-secret:}")
    private String authInternalSecret;

    @Value("${services.stations.url:https://voltfind.onrender.com}")
    private String stationsServiceUrl;

    @Value("${services.stations.internal-secret:}")
    private String stationsInternalSecret;

    @Value("${services.contact-us.url:https://contactus-service-vw4f.onrender.com}")
    private String contactUsServiceUrl;

    @Value("${services.contact-us.internal-secret:}")
    private String contactUsInternalSecret;

    @Value("${services.chatbot.url:https://chatbot-service-xkzw.onrender.com}")
    private String chatbotServiceUrl;

    @Value("${services.chatbot.internal-secret:}")
    private String chatbotInternalSecret;

    @Bean
    public CorsWebFilter corsWebFilter() {
        List<String> allowedOrigins = new java.util.ArrayList<>(Arrays.stream(allowedOriginsRaw.split(","))
                .map(String::trim)
                .filter(StringUtils::hasText)
                .toList());

        for (String defaultOrigin : List.of("https://*.vercel.app", "https://*.netlify.app")) {
            if (!allowedOrigins.contains(defaultOrigin)) {
                allowedOrigins.add(defaultOrigin);
            }
        }

        CorsConfiguration corsConfiguration = new CorsConfiguration();
        corsConfiguration.setAllowedOriginPatterns(allowedOrigins);
        corsConfiguration.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        corsConfiguration.setAllowedHeaders(List.of("*"));
        corsConfiguration.setAllowCredentials(true);
        corsConfiguration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource src = new UrlBasedCorsConfigurationSource();
        src.registerCorsConfiguration("/api/**", corsConfiguration);
        return new CorsWebFilter(src);
    }

    @Bean
    public RouteLocator customRouteLocator(RouteLocatorBuilder builder) {
        return builder.routes()
                .route("auth-service", r -> r.path("/api/auth/**", "/api/oauth2/**", "/api/login/oauth2/**")
                        .filters(f -> applyUpstreamFilters(f.stripPrefix(1), authServiceUrl, authInternalSecret))
                        .uri(authServiceUrl))
                .route("stations-service", r -> r.path("/api/stations/**", "/api/location/**", "/api/station-service/**")
                        .filters(f -> applyUpstreamFilters(f, stationsServiceUrl, stationsInternalSecret))
                        .uri(stationsServiceUrl))
                .route("contact-us-service", r -> r.path("/api/contact-us", "/api/contact-us/**")
                        .filters(f -> applyUpstreamFilters(f, contactUsServiceUrl, contactUsInternalSecret))
                        .uri(contactUsServiceUrl))
                .route("chatbot-service", r -> r.path("/api/chat", "/api/chat/**")
                        .filters(f -> applyUpstreamFilters(f, chatbotServiceUrl, chatbotInternalSecret))
                        .uri(chatbotServiceUrl))
                .build();
    }


    private GatewayFilterSpec applyUpstreamFilters(GatewayFilterSpec spec, String targetUrl, String internalSecret) {
        if (StringUtils.hasText(internalSecret)) {
            spec.addRequestHeader("X-Internal-Secret", internalSecret);
        }
        URI targetUri = URI.create(targetUrl);
        if ("https".equalsIgnoreCase(targetUri.getScheme()) && StringUtils.hasText(targetUri.getAuthority())) {
            spec.setRequestHeader("Host", targetUri.getAuthority());
        }
        spec.filter((exchange, chain) -> {
            String clientIp = extractClientIp(exchange.getRequest());
            if (StringUtils.hasText(clientIp)) {
                var mutatedRequest = exchange.getRequest().mutate()
                        .header("X-Voltfind-Client-Ip", clientIp)
                        .build();
                return chain.filter(exchange.mutate().request(mutatedRequest).build());
            }
            return chain.filter(exchange);
        });
        return spec;
    }

    private String extractClientIp(org.springframework.http.server.reactive.ServerHttpRequest request) {
        List<String> headerCandidates = List.of(
                "X-Nf-Client-Connection-Ip",
                "X-Vercel-Forwarded-For",
                "CF-Connecting-IP",
                "True-Client-IP",
                "X-Real-IP",
                "X-Forwarded-For"
        );
        for (String headerName : headerCandidates) {
            String val = request.getHeaders().getFirst(headerName);
            if (StringUtils.hasText(val)) {
                String first = val.split(",")[0].trim();
                if (StringUtils.hasText(first)) {
                    return first;
                }
            }
        }
        InetSocketAddress remoteAddress = request.getRemoteAddress();
        return (remoteAddress != null && remoteAddress.getAddress() != null)
                ? remoteAddress.getAddress().getHostAddress()
                : null;
    }
}
