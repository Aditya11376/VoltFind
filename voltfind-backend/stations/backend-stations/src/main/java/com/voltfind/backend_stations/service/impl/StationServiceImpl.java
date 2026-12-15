package com.voltfind.backend_stations.service.impl;

import com.github.benmanes.caffeine.cache.stats.CacheStats;
import com.voltfind.backend_stations.config.AppConfig;
import com.voltfind.backend_stations.dsa.ConnectorBitmask;
import com.voltfind.backend_stations.dsa.GeoHashUtil;
import com.voltfind.backend_stations.dsa.StationKDTree;
import com.voltfind.backend_stations.dto.*;
import com.voltfind.backend_stations.entity.Station;
import com.voltfind.backend_stations.exception.StationNotFoundException;
import com.voltfind.backend_stations.repository.StationRepository;
import com.voltfind.backend_stations.service.IStationService;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCache;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class StationServiceImpl implements IStationService {

    private static final double DEFAULT_RADIUS_KM = 50.0;
    private static final int DEFAULT_LIMIT = 100;
    private static final TypeReference<List<ConnectionDto>> CONNECTIONS_TYPE = new TypeReference<>() {};

    private final StationRepository stationRepository;
    private final JdbcTemplate jdbcTemplate;
    private final StationKDTree kdTree;
    private final CacheManager cacheManager;
    private final GossipSyncClient gossipSyncClient;
    private final ObjectMapper objectMapper;

    @PostConstruct
    public void warmUpKdTreeFromDatabase() {
        try {
            List<Station> allStations = stationRepository.findAll();
            kdTree.rebuild(allStations);
            log.info("Startup warm-up loaded {} stations across {} active 10km cells into 2D KD-Tree",
                    kdTree.size(), kdTree.activeCellCount());
        } catch (Exception ex) {
            log.warn("Could not warm KD-Tree from Neon DB on startup: {}", ex.getMessage());
        }
    }

    @Override
    @SuppressWarnings("unchecked")
    public List<StationResponseDto> findNearbyStations(NearbyStationRequest request) {
        double lat = request.lat();
        double lon = request.lon();
        int requestedMask = ConnectorBitmask.fromRequest(request.connectorType());
        double radiusKm = request.radiusKm() != null && request.radiusKm() > 0 ? request.radiusKm() : DEFAULT_RADIUS_KM;
        int limit = request.limit() != null && request.limit() > 0 ? Math.min(request.limit(), 100) : DEFAULT_LIMIT;

        String cellKey = GeoHashUtil.cellKey(lat, lon);
        String queryCacheKey = cellKey + "|" + requestedMask + "|" + radiusKm + "|" + limit;
        String negativeCacheKey = cellKey + "|" + requestedMask + "|" + radiusKm;

        Cache nearbyCache = cacheManager.getCache(AppConfig.CACHE_STATIONS_NEARBY);
        if (nearbyCache != null) {
            List<StationResponseDto> cached = nearbyCache.get(queryCacheKey, List.class);
            if (cached != null && !cached.isEmpty()) {
                return cached;
            }
        }

        Cache negativeCache = cacheManager.getCache(AppConfig.CACHE_NEGATIVE_REGIONS);
        if (negativeCache != null && Boolean.TRUE.equals(negativeCache.get(negativeCacheKey, Boolean.class))) {
            return List.of();
        }

        // L1: Query Balanced 2D KD-Tree in RAM
        List<StationKDTree.SearchResult> kdHits = kdTree.findNearest(lat, lon, requestedMask, radiusKm, limit);

        // L2: Fallback to Neon DB bounding box if KD-Tree is cold/empty
        if (kdHits.isEmpty() && kdTree.size() == 0) {
            kdHits = queryNeonFallbackAndWarmTree(lat, lon, requestedMask, radiusKm, limit);
        }

        if (kdHits.isEmpty()) {
            if (negativeCache != null) {
                negativeCache.put(negativeCacheKey, Boolean.TRUE);
            }
            return List.of();
        }

        List<StationResponseDto> response = kdHits.stream()
                .map(hit -> toDto(hit.station(), hit.distanceKm()))
                .toList();

        if (nearbyCache != null) {
            nearbyCache.put(queryCacheKey, response);
        }
        return response;
    }

    @Override
    public PaginatedResponseDto<StationResponseDto> searchStations(String city, int page, int size) {
        int safePage = Math.max(1, page);
        int safeSize = Math.max(1, Math.min(size, 100));
        PageRequest pageable = PageRequest.of(safePage - 1, safeSize, Sort.by("id").ascending());

        Page<Station> resultPage = StringUtils.hasText(city)
                ? stationRepository.findByTownContainingIgnoreCaseOrTitleContainingIgnoreCase(
                        city.trim(), city.trim(), pageable)
                : stationRepository.findAll(pageable);

        List<StationResponseDto> content = resultPage.getContent().stream()
                .map(st -> toDto(st, null))
                .toList();

        return new PaginatedResponseDto<>(
                content,
                safePage,
                safeSize,
                resultPage.getTotalElements(),
                resultPage.getTotalPages()
        );
    }

    @Override
    public StationResponseDto getStationById(Long id) {
        if (id == null) {
            throw new IllegalArgumentException("Station ID is required");
        }

        Cache idCache = cacheManager.getCache(AppConfig.CACHE_STATION_BY_ID);
        if (idCache != null) {
            StationResponseDto cached = idCache.get(id, StationResponseDto.class);
            if (cached != null) return cached;
        }

        Station fromRam = kdTree.findById(id);
        Station station = fromRam != null
                ? fromRam
                : stationRepository.findById(id)
                        .orElseThrow(() -> new StationNotFoundException("Station not found with id: " + id));

        StationResponseDto dto = toDto(station, null);
        if (idCache != null) {
            idCache.put(id, dto);
        }
        return dto;
    }

    @Override
    public Map<String, Object> getCacheStats() {
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("kdTreeNodes", kdTree.size());
        stats.put("activeCells", kdTree.activeCellCount());

        Cache cache = cacheManager.getCache(AppConfig.CACHE_STATIONS_NEARBY);
        if (cache instanceof CaffeineCache caffeineCache) {
            CacheStats nativeStats = caffeineCache.getNativeCache().stats();
            stats.put("caffeineHitRate", nativeStats.hitRate());
            stats.put("caffeineHits", nativeStats.hitCount());
            stats.put("caffeineMisses", nativeStats.missCount());
            stats.put("caffeineSize", caffeineCache.getNativeCache().estimatedSize());
        }
        return stats;
    }

    @Override
    @Transactional
    public int upsertStations(List<StationResponseDto> stations, boolean broadcastToPeers) {
        if (stations == null || stations.isEmpty()) return 0;

        Instant now = Instant.now();
        List<Station> entities = stations.stream()
                .map(this::toEntity)
                .filter(Objects::nonNull)
                .peek(st -> {
                    st.setUpdatedAt(now);
                    if (st.getCellKey() == null && st.getLatitude() != null && st.getLongitude() != null) {
                        st.setCellKey(GeoHashUtil.cellKey(st.getLatitude(), st.getLongitude()));
                    }
                    if (st.getConnectorMask() == null) {
                        st.setConnectorMask(0);
                    }
                })
                .toList();

        if (entities.isEmpty()) return 0;

        String upsertSql = """
                INSERT INTO stations (
                    id, title, address_line1, town, postcode, state_or_province,
                    status_title, operator_title, latitude, longitude,
                    connector_mask, connections_json, cell_key, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (id) DO UPDATE SET
                    title = EXCLUDED.title,
                    address_line1 = EXCLUDED.address_line1,
                    town = EXCLUDED.town,
                    postcode = EXCLUDED.postcode,
                    state_or_province = EXCLUDED.state_or_province,
                    status_title = EXCLUDED.status_title,
                    operator_title = EXCLUDED.operator_title,
                    latitude = EXCLUDED.latitude,
                    longitude = EXCLUDED.longitude,
                    connector_mask = EXCLUDED.connector_mask,
                    connections_json = EXCLUDED.connections_json,
                    cell_key = EXCLUDED.cell_key,
                    updated_at = EXCLUDED.updated_at
                """;

        Timestamp ts = Timestamp.from(now);
        int batchSize = 500;
        for (int i = 0; i < entities.size(); i += batchSize) {
            List<Station> chunk = entities.subList(i, Math.min(i + batchSize, entities.size()));
            jdbcTemplate.batchUpdate(upsertSql, chunk, chunk.size(), (ps, st) -> {
                ps.setLong(1, st.getId());
                ps.setString(2, st.getTitle());
                ps.setString(3, st.getAddressLine1());
                ps.setString(4, st.getTown());
                ps.setString(5, st.getPostcode());
                ps.setString(6, st.getStateOrProvince());
                ps.setString(7, st.getStatusTitle());
                ps.setString(8, st.getOperatorTitle());
                ps.setDouble(9, st.getLatitude());
                ps.setDouble(10, st.getLongitude());
                ps.setInt(11, st.getConnectorMask());
                ps.setString(12, st.getConnectionsJson());
                ps.setString(13, st.getCellKey());
                ps.setTimestamp(14, ts);
            });
        }

        kdTree.upsertBatch(entities);
        evictAllCaches();

        if (broadcastToPeers) {
            List<StationResponseDto> savedDtos = entities.stream()
                    .map(st -> toDto(st, null))
                    .toList();
            gossipSyncClient.broadcastStationsAsync(savedDtos);
        }
        return entities.size();
    }

    @Override
    public int ingestGossipStations(List<StationResponseDto> stations) {
        if (stations == null || stations.isEmpty()) return 0;

        List<Station> entities = stations.stream()
                .map(this::toEntity)
                .filter(Objects::nonNull)
                .toList();

        if (entities.isEmpty()) return 0;

        kdTree.upsertBatch(entities);
        evictAllCaches();
        return entities.size();
    }

    private List<StationKDTree.SearchResult> queryNeonFallbackAndWarmTree(
            double lat, double lon, int requestedMask, double radiusKm, int limit) {
        double latDelta = radiusKm / 111.0;
        double lonDelta = radiusKm / (111.0 * Math.max(0.2, Math.cos(Math.toRadians(lat))));

        List<Station> dbMatches = stationRepository.findByLatitudeBetweenAndLongitudeBetween(
                lat - latDelta, lat + latDelta,
                lon - lonDelta, lon + lonDelta
        );

        if (dbMatches.isEmpty()) {
            return List.of();
        }

        kdTree.upsertBatch(dbMatches);

        return dbMatches.stream()
                .filter(st -> ConnectorBitmask.matches(
                        st.getConnectorMask() != null ? st.getConnectorMask() : 0,
                        requestedMask))
                .map(st -> new StationKDTree.SearchResult(
                        st, GeoHashUtil.haversineKm(lat, lon, st.getLatitude(), st.getLongitude())))
                .filter(hit -> hit.distanceKm() <= radiusKm)
                .sorted(Comparator.comparingDouble(StationKDTree.SearchResult::distanceKm))
                .limit(limit)
                .toList();
    }

    private void evictAllCaches() {
        for (String name : cacheManager.getCacheNames()) {
            Cache c = cacheManager.getCache(name);
            if (c != null) c.clear();
        }
    }

    private StationResponseDto toDto(Station st, Double distanceKm) {
        List<ConnectionDto> connections = parseConnections(st.getConnectionsJson());
        Double roundedDist = distanceKm != null ? Math.round(distanceKm * 100.0) / 100.0 : null;

        AddressInfoDto addressInfo = new AddressInfoDto(
                st.getTitle(),
                st.getAddressLine1(),
                st.getTown(),
                st.getPostcode(),
                st.getLatitude(),
                st.getLongitude()
        );

        return new StationResponseDto(
                st.getId(),
                st.getTitle(),
                st.getTown(),
                st.getLatitude(),
                st.getLongitude(),
                roundedDist,
                st.getId(),
                addressInfo,
                new StationResponseDto.TitleDto(st.getStatusTitle() != null ? st.getStatusTitle() : "Operational"),
                new StationResponseDto.TitleDto(st.getOperatorTitle()),
                connections
        );
    }

    private Station toEntity(StationResponseDto dto) {
        if (dto == null) return null;
        Long id = dto.ocmId() != null ? dto.ocmId() : dto.id();
        AddressInfoDto addr = dto.addressInfo();
        Double lat = addr != null && addr.latitude() != null ? addr.latitude() : dto.latitude();
        Double lon = addr != null && addr.longitude() != null ? addr.longitude() : dto.longitude();
        String title = addr != null && StringUtils.hasText(addr.title()) ? addr.title() : dto.name();

        if (id == null || lat == null || lon == null || !StringUtils.hasText(title)) {
            return null;
        }

        List<ConnectionDto> connections = dto.connections() != null ? dto.connections() : List.of();
        int mask = ConnectorBitmask.fromConnections(connections);

        return Station.builder()
                .id(id)
                .title(title.trim())
                .addressLine1(addr != null ? addr.addressLine1() : null)
                .town(addr != null && StringUtils.hasText(addr.town()) ? addr.town() : dto.city())
                .postcode(addr != null ? addr.postcode() : null)
                .statusTitle(dto.statusType() != null && StringUtils.hasText(dto.statusType().title())
                        ? dto.statusType().title() : "Operational")
                .operatorTitle(dto.operatorInfo() != null ? dto.operatorInfo().title() : null)
                .connectorMask(mask)
                .connectionsJson(serializeConnections(connections))
                .latitude(lat)
                .longitude(lon)
                .cellKey(GeoHashUtil.cellKey(lat, lon))
                .build();
    }

    private List<ConnectionDto> parseConnections(String json) {
        if (!StringUtils.hasText(json)) return List.of();
        try {
            return objectMapper.readValue(json, CONNECTIONS_TYPE);
        } catch (Exception ex) {
            log.warn("Failed to parse connectionsJson: {}", ex.getMessage());
            return List.of();
        }
    }

    private String serializeConnections(List<ConnectionDto> connections) {
        if (connections == null || connections.isEmpty()) return "[]";
        try {
            return objectMapper.writeValueAsString(connections);
        } catch (Exception ex) {
            log.warn("Failed to serialize connections: {}", ex.getMessage());
            return "[]";
        }
    }
}
