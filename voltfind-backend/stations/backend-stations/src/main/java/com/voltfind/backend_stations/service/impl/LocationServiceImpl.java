package com.voltfind.backend_stations.service.impl;

import com.voltfind.backend_stations.config.AppConfig;
import com.voltfind.backend_stations.dto.IpLocationDto;
import com.voltfind.backend_stations.service.ILocationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class LocationServiceImpl implements ILocationService {

    private static final IpLocationDto INDIA_FALLBACK =
            new IpLocationDto(28.6139, 77.2090, "New Delhi", "IN");

    private final RestClient restClient;

    @Value("${ip.location.url:https://ipapi.co}")
    private String ipLocationBaseUrl;

    @Override
    @Cacheable(cacheNames = AppConfig.CACHE_IP_LOCATION, key = "#clientIp != null ? #clientIp : 'default'")
    public IpLocationDto resolveLocationByIp(String clientIp) {
        if (isPrivateOrInternalIp(clientIp)) {
            log.debug("Private/internal IP '{}', using India default center", clientIp);
            return INDIA_FALLBACK;
        }
        try {
            String base = ipLocationBaseUrl.replaceAll("/+$", "");
            String uri = base + "/" + clientIp.trim() + "/json/";

            Map<String, Object> body = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (body != null) {
                Double lat = toDouble(body.get("latitude"));
                Double lon = toDouble(body.get("longitude"));
                if (lat != null && lon != null) {
                    String countryCode = body.get("country_code") != null
                            ? String.valueOf(body.get("country_code"))
                            : (body.get("countryCode") != null ? String.valueOf(body.get("countryCode")) : "IN");
                    // Dataset is India-only: prevent cloud proxy/datacenter IPs (e.g. Render SG) from moving the map outside India
                    if (!"IN".equalsIgnoreCase(countryCode.trim())) {
                        log.info("Resolved IP '{}' outside India ({}), falling back to New Delhi, IN", clientIp, countryCode);
                        return INDIA_FALLBACK;
                    }
                    String city = body.get("city") != null ? String.valueOf(body.get("city")) : "New Delhi";
                    return new IpLocationDto(lat, lon, city, "IN");
                }
            }
        } catch (Exception ex) {
            log.warn("IP geolocation lookup failed for {}: {}", clientIp, ex.getMessage());
        }
        return INDIA_FALLBACK;
    }

    private boolean isPrivateOrInternalIp(String ip) {
        if (!StringUtils.hasText(ip)) {
            return true;
        }
        String trimmed = ip.trim().toLowerCase();
        if ("127.0.0.1".equals(trimmed)
                || "0:0:0:0:0:0:0:1".equals(trimmed)
                || "::1".equals(trimmed)
                || trimmed.startsWith("192.168.")
                || trimmed.startsWith("10.")
                || trimmed.startsWith("127.")
                || trimmed.startsWith("fe80:")
                || trimmed.startsWith("fc")
                || trimmed.startsWith("fd")) {
            return true;
        }
        if (trimmed.startsWith("172.")) {
            String[] parts = trimmed.split("\\.");
            if (parts.length >= 2) {
                try {
                    int second = Integer.parseInt(parts[1]);
                    if (second >= 16 && second <= 31) return true;
                } catch (NumberFormatException ignored) {}
            }
        }
        if (trimmed.startsWith("100.")) {
            String[] parts = trimmed.split("\\.");
            if (parts.length >= 2) {
                try {
                    int second = Integer.parseInt(parts[1]);
                    if (second >= 64 && second <= 127) return true;
                } catch (NumberFormatException ignored) {}
            }
        }
        return false;
    }

    private Double toDouble(Object val) {
        if (val instanceof Number num) {
            return num.doubleValue();
        }
        if (val instanceof String str && StringUtils.hasText(str)) {
            try {
                return Double.parseDouble(str.trim());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        return null;
    }
}
