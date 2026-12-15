package com.voltfind.backend_stations.service.impl;

import com.voltfind.backend_stations.dto.AddressInfoDto;
import com.voltfind.backend_stations.dto.ConnectionDto;
import com.voltfind.backend_stations.dto.StationResponseDto;
import com.voltfind.backend_stations.repository.StationRepository;
import com.voltfind.backend_stations.service.IStationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Slf4j
@Component
@RequiredArgsConstructor
public class IndiaStationSeeder implements ApplicationRunner {

    private final StationRepository stationRepository;
    private final IStationService stationService;
    private final RestClient restClient;

    @Value("${openchargemap.api.url:https://api.openchargemap.io/v3/poi}")
    private String ocmApiUrl;

    @Value("${openchargemap.api.key:}")
    private String ocmApiKey;

    @Override
    public void run(ApplicationArguments args) {
        if (stationRepository.count() > 0) {
            log.info("Neon DB already contains stations; skipping one-time India OpenChargeMap seed.");
            return;
        }
        if (!StringUtils.hasText(ocmApiKey)) {
            log.warn("Neon DB 'stations' table is empty and OPENCHARGEMAP_API_KEY is not set. " +
                    "Set OPENCHARGEMAP_API_KEY in .env or POST to /api/stations/seed to populate stations.");
            return;
        }
        try {
            int seeded = seedIndiaFromOpenChargeMap();
            log.info("One-time India seed complete: saved {} stations to Neon DB & 2D KD-Tree.", seeded);
        } catch (Exception ex) {
            log.error("One-time India OpenChargeMap seed failed: {}", ex.getMessage());
        }
    }

    public int seedIndiaFromOpenChargeMap() {
        if (!StringUtils.hasText(ocmApiKey)) {
            throw new IllegalStateException("OPENCHARGEMAP_API_KEY is required to seed from OpenChargeMap.");
        }

        String url = ocmApiUrl.replaceAll("/+$", "")
                + "?output=json&countrycode=IN&maxresults=5000&compact=false&verbose=false";

        List<Map<String, Object>> rawPois = restClient.get()
                .uri(url)
                .header("X-API-Key", ocmApiKey.trim())
                .header("User-Agent", "VoltFind-Stations-Service/1.0")
                .retrieve()
                .body(new ParameterizedTypeReference<>() {});

        if (rawPois == null || rawPois.isEmpty()) {
            return 0;
        }

        List<StationResponseDto> mapped = new ArrayList<>(rawPois.size());
        for (Map<String, Object> poi : rawPois) {
            StationResponseDto dto = mapOcmPoi(poi);
            if (dto != null) {
                mapped.add(dto);
            }
        }
        return stationService.upsertStations(mapped, true);
    }

    @SuppressWarnings("unchecked")
    private StationResponseDto mapOcmPoi(Map<String, Object> poi) {
        if (poi == null) return null;
        Long id = toLong(poi.get("ID"));
        Map<String, Object> addrMap = poi.get("AddressInfo") instanceof Map<?, ?> m ? (Map<String, Object>) m : null;
        if (id == null || addrMap == null) return null;

        Double lat = toDouble(addrMap.get("Latitude"));
        Double lon = toDouble(addrMap.get("Longitude"));
        String title = asString(addrMap.get("Title"));
        if (lat == null || lon == null || !StringUtils.hasText(title)) {
            return null;
        }

        AddressInfoDto addr = new AddressInfoDto(
                title,
                asString(addrMap.get("AddressLine1")),
                asString(addrMap.get("Town")),
                asString(addrMap.get("Postcode")),
                lat,
                lon
        );

        String statusTitle = extractNestedTitle(poi.get("StatusType"), "Operational");
        String operatorTitle = extractNestedTitle(poi.get("OperatorInfo"), null);

        List<ConnectionDto> connections = new ArrayList<>();
        if (poi.get("Connections") instanceof List<?> rawConns) {
            for (Object item : rawConns) {
                if (!(item instanceof Map<?, ?> cMap)) continue;
                String connTitle = extractNestedTitle(cMap.get("ConnectionType"), null);
                if (!StringUtils.hasText(connTitle)) {
                    connTitle = mapConnectionTypeId(toLong(cMap.get("ConnectionTypeID")));
                }
                Double powerKw = toDouble(cMap.get("PowerKW"));
                Integer qty = toInt(cMap.get("Quantity"), 1);
                connections.add(new ConnectionDto(
                        new ConnectionDto.ConnectionTypeDto(connTitle),
                        powerKw,
                        qty
                ));
            }
        }

        return new StationResponseDto(
                id,
                title,
                addr.town(),
                lat,
                lon,
                null,
                id,
                addr,
                new StationResponseDto.TitleDto(statusTitle),
                new StationResponseDto.TitleDto(operatorTitle),
                connections
        );
    }

    private String extractNestedTitle(Object obj, String fallback) {
        if (obj instanceof Map<?, ?> m && m.get("Title") != null) {
            String t = String.valueOf(m.get("Title")).trim();
            if (!t.isEmpty()) return t;
        }
        return fallback;
    }

    private String mapConnectionTypeId(Long typeId) {
        if (typeId == null) return "Standard EV Port";
        return switch (typeId.intValue()) {
            case 33 -> "CCS (Type 2)";
            case 25 -> "Type 2 (Socket Only)";
            case 2 -> "CHAdeMO";
            case 1 -> "Type 1 (J1772)";
            default -> "Standard EV Port";
        };
    }

    private String asString(Object val) {
        return val != null ? String.valueOf(val) : null;
    }

    private Long toLong(Object val) {
        return val instanceof Number n ? n.longValue() : null;
    }

    private Double toDouble(Object val) {
        return val instanceof Number n ? n.doubleValue() : null;
    }

    private Integer toInt(Object val, int fallback) {
        return val instanceof Number n ? n.intValue() : fallback;
    }
}
