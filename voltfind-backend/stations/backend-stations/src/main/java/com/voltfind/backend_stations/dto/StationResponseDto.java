package com.voltfind.backend_stations.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record StationResponseDto(
        Long id,
        String name,
        String city,
        Double latitude,
        Double longitude,
        Double distanceKm,

        @JsonProperty("ID") Long ocmId,
        @JsonProperty("AddressInfo") AddressInfoDto addressInfo,
        @JsonProperty("StatusType") TitleDto statusType,
        @JsonProperty("OperatorInfo") TitleDto operatorInfo,
        @JsonProperty("Connections") List<ConnectionDto> connections
) {
    public record TitleDto(
            @JsonProperty("Title") String title
    ) {}
}
