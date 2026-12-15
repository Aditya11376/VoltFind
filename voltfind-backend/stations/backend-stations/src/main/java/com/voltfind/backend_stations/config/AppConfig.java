package com.voltfind.backend_stations.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.List;

@Configuration
@EnableCaching
public class AppConfig {

    public static final String CACHE_STATIONS_NEARBY = "stationsNearby";
    public static final String CACHE_STATION_BY_ID = "stationById";
    public static final String CACHE_NEGATIVE_REGIONS = "negativeRegions";
    public static final String CACHE_IP_LOCATION = "ipLocation";

    @Bean
    public RestClient restClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(30));
        return RestClient.builder()
                .requestFactory(factory)
                .build();
    }

    @Bean
    public CacheManager cacheManager() {
        CaffeineCacheManager manager = new CaffeineCacheManager();
        manager.setCacheNames(List.of(
                CACHE_STATIONS_NEARBY,
                CACHE_STATION_BY_ID,
                CACHE_NEGATIVE_REGIONS,
                CACHE_IP_LOCATION
        ));
        manager.setCaffeine(
                Caffeine.newBuilder()
                        .maximumSize(5_000)
                        .expireAfterWrite(Duration.ofMinutes(20))
                        .recordStats()
        );
        return manager;
    }
}
