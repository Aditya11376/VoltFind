package com.voltfind.backend_stations.dto;

import java.time.Instant;

public record ErrorResponseDto(
        String apiPath,
        int statusCode,
        String errorMessage,
        Instant errorTime
) {}
