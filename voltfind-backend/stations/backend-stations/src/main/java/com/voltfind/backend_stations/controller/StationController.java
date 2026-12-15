package com.voltfind.backend_stations.controller;

import com.voltfind.backend_stations.dto.NearbyStationRequest;
import com.voltfind.backend_stations.dto.PaginatedResponseDto;
import com.voltfind.backend_stations.dto.StationResponseDto;
import com.voltfind.backend_stations.service.IStationService;
import com.voltfind.backend_stations.service.impl.IndiaStationSeeder;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/stations")
@RequiredArgsConstructor
public class StationController {

    private static final String VOLTFIND_JSON = "application/vnd.voltfind+json;v=1.0";

    private final IStationService stationService;
    private final IndiaStationSeeder indiaStationSeeder;
    private final InternalSecretValidator secretValidator;

    @PostMapping(
            value = "/nearby",
            produces = {VOLTFIND_JSON, MediaType.APPLICATION_JSON_VALUE}
    )
    public ResponseEntity<List<StationResponseDto>> nearbyPost(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @Valid @RequestBody NearbyStationRequest request) {
        secretValidator.validateOrThrow(secretHeader);
        return ResponseEntity.ok(stationService.findNearbyStations(request));
    }

    @GetMapping(
            value = "/nearby",
            produces = {VOLTFIND_JSON, MediaType.APPLICATION_JSON_VALUE}
    )
    public ResponseEntity<List<StationResponseDto>> nearbyGet(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @RequestParam double lat,
            @RequestParam double lon,
            @RequestParam(required = false) String connectorType,
            @RequestParam(required = false) Double radiusKm,
            @RequestParam(required = false) Integer limit) {
        secretValidator.validateOrThrow(secretHeader);
        NearbyStationRequest request = new NearbyStationRequest(lat, lon, connectorType, radiusKm, limit);
        return ResponseEntity.ok(stationService.findNearbyStations(request));
    }

    @GetMapping(produces = {MediaType.APPLICATION_JSON_VALUE, VOLTFIND_JSON})
    public ResponseEntity<PaginatedResponseDto<StationResponseDto>> listStations(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @RequestParam(required = false) String city,
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "12") int size) {
        secretValidator.validateOrThrow(secretHeader);
        return ResponseEntity.ok(stationService.searchStations(city, page, size));
    }

    @GetMapping(value = "/{id}", produces = {MediaType.APPLICATION_JSON_VALUE, VOLTFIND_JSON})
    public ResponseEntity<StationResponseDto> getById(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @PathVariable Long id) {
        secretValidator.validateOrThrow(secretHeader);
        return ResponseEntity.ok(stationService.getStationById(id));
    }

    @GetMapping(value = "/cache-stats", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> cacheStats(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader) {
        secretValidator.validateOrThrow(secretHeader);
        return ResponseEntity.ok(stationService.getCacheStats());
    }

    @PostMapping(value = "/seed", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> seedStations(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @RequestBody List<StationResponseDto> stations) {
        secretValidator.validateOrThrow(secretHeader);
        int savedCount = stationService.upsertStations(stations, true);
        return ResponseEntity.ok(Map.of(
                "status", "SEEDED",
                "savedCount", savedCount
        ));
    }

    @PostMapping(value = "/seed/india", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> seedIndiaFromOpenChargeMap(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader) {
        secretValidator.validateOrThrow(secretHeader);
        int savedCount = indiaStationSeeder.seedIndiaFromOpenChargeMap();
        return ResponseEntity.ok(Map.of(
                "status", "SEEDED_INDIA",
                "savedCount", savedCount
        ));
    }
}
