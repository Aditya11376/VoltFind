package com.voltfind.backend_stations.dto;

import java.util.List;

public record PaginatedResponseDto<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages
) {}
