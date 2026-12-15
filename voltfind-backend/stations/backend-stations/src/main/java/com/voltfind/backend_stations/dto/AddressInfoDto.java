package com.voltfind.backend_stations.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

public record AddressInfoDto(
        @JsonProperty("Title") String title,
        @JsonProperty("AddressLine1") String addressLine1,
        @JsonProperty("Town") String town,
        @JsonProperty("Postcode") String postcode,
        @JsonProperty("Latitude") Double latitude,
        @JsonProperty("Longitude") Double longitude
) {}
