package com.voltfind.backend_stations.service;

import com.voltfind.backend_stations.dto.NearbyStationRequest;
import com.voltfind.backend_stations.dto.PaginatedResponseDto;
import com.voltfind.backend_stations.dto.StationResponseDto;

import java.util.List;
import java.util.Map;

public interface IStationService {

    List<StationResponseDto> findNearbyStations(NearbyStationRequest request);

    PaginatedResponseDto<StationResponseDto> searchStations(String city, int page, int size);

    StationResponseDto getStationById(Long id);

    Map<String, Object> getCacheStats();

    int upsertStations(List<StationResponseDto> stations, boolean broadcastToPeers);

    int ingestGossipStations(List<StationResponseDto> stations);
}
