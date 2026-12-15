package com.voltfind.backend_stations.controller;

import com.voltfind.backend_stations.dto.StationResponseDto;
import com.voltfind.backend_stations.service.IStationService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/internal/gossip")
@RequiredArgsConstructor
public class GossipController {

    private final IStationService stationService;
    private final InternalSecretValidator secretValidator;

    @PostMapping(value = "/stations", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> receiveGossipStations(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            @RequestBody List<StationResponseDto> stations) {
        secretValidator.validateOrThrow(secretHeader);
        int ingested = stationService.ingestGossipStations(stations);
        return ResponseEntity.ok(Map.of(
                "status", "INGESTED",
                "ingestedCount", ingested
        ));
    }
}
