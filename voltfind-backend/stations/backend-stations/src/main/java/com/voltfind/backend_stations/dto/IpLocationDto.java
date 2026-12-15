package com.voltfind.backend_stations.dto;

public record IpLocationDto(
        Double latitude,
        Double longitude,
        String city,
        String countryCode
) {}
