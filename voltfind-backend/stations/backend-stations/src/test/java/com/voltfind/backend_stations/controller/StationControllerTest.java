package com.voltfind.backend_stations.controller;

import com.voltfind.backend_stations.dto.*;
import com.voltfind.backend_stations.service.ILocationService;
import com.voltfind.backend_stations.service.IStationService;
import com.voltfind.backend_stations.service.impl.IndiaStationSeeder;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.Map;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest({StationController.class, LocationController.class, HealthController.class})
@Import(InternalSecretValidator.class)
@TestPropertySource(properties = "app.internal.secret=")
class StationControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private IStationService stationService;

    @MockitoBean
    private IndiaStationSeeder indiaStationSeeder;

    @MockitoBean
    private ILocationService locationService;

    @Test
    void healthEndpointReturnsUp() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void nearbyStationsReturnsVoltfindJson() throws Exception {
        StationResponseDto dto = new StationResponseDto(
                101L,
                "CP EV Hub",
                "New Delhi",
                28.6315,
                77.2167,
                2.1,
                101L,
                new AddressInfoDto("CP EV Hub", "Connaught Place", "New Delhi", "110001", 28.6315, 77.2167),
                new StationResponseDto.TitleDto("Operational"),
                new StationResponseDto.TitleDto("Tata Power"),
                List.of(new ConnectionDto(new ConnectionDto.ConnectionTypeDto("CCS (Type 2)"), 60.0, 2))
        );

        when(stationService.findNearbyStations(any())).thenReturn(List.of(dto));

        mockMvc.perform(post("/api/stations/nearby")
                        .contentType(MediaType.APPLICATION_JSON)
                        .accept("application/vnd.voltfind+json;v=1.0")
                        .content("{\"lat\":28.6139,\"lon\":77.2090,\"connectorType\":\"33\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].ID").value(101))
                .andExpect(jsonPath("$[0].AddressInfo.Title").value("CP EV Hub"));
    }

    @Test
    void ipLocationReturnsCoordinates() throws Exception {
        when(locationService.resolveLocationByIp("203.0.113.10"))
                .thenReturn(new IpLocationDto(28.6139, 77.2090, "New Delhi", "IN"));

        mockMvc.perform(get("/api/location/ip")
                        .header("X-Voltfind-Client-Ip", "203.0.113.10")
                        .header("X-Forwarded-For", "198.51.100.2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.city").value("New Delhi"))
                .andExpect(jsonPath("$.countryCode").value("IN"));
    }

    @Test
    void cacheStatsReturnsMetrics() throws Exception {
        when(stationService.getCacheStats()).thenReturn(Map.of("kdTreeNodes", 3, "activeCells", 2));

        mockMvc.perform(get("/api/stations/cache-stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kdTreeNodes").value(3));
    }
}
