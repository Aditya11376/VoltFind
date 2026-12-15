package com.voltfind.backend_stations.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record ConnectionDto(
        @JsonProperty("ConnectionType") ConnectionTypeDto connectionType,
        @JsonProperty("PowerKW") Double powerKW,
        @JsonProperty("Quantity") Integer quantity
) {
    public record ConnectionTypeDto(
            @JsonProperty("Title") String title
    ) {}
}
