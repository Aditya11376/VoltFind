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
        try {
            String base = ipLocationBaseUrl.replaceAll("/+$", "");
            boolean isPrivate = !StringUtils.hasText(clientIp)
                    || "127.0.0.1".equals(clientIp)
                    || "0:0:0:0:0:0:0:1".equals(clientIp)
                    || "::1".equals(clientIp)
                    || clientIp.startsWith("192.168.")
                    || clientIp.startsWith("10.")
                    || clientIp.startsWith("172.16.");

            String uri = isPrivate ? (base + "/json/") : (base + "/" + clientIp + "/json/");

            Map<String, Object> body = restClient.get()
                    .uri(uri)
                    .retrieve()
                    .body(new ParameterizedTypeReference<>() {});

            if (body != null) {
                Double lat = toDouble(body.get("latitude"));
                Double lon = toDouble(body.get("longitude"));
                if (lat != null && lon != null) {
                    String city = body.get("city") != null ? String.valueOf(body.get("city")) : "New Delhi";
                    String countryCode = body.get("country_code") != null
                            ? String.valueOf(body.get("country_code"))
                            : (body.get("countryCode") != null ? String.valueOf(body.get("countryCode")) : "IN");
                    return new IpLocationDto(lat, lon, city, countryCode);
                }
            }
        } catch (Exception ex) {
            log.warn("IP geolocation lookup failed for {}: {}", clientIp, ex.getMessage());
        }
        return INDIA_FALLBACK;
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
