package com.voltfind.backend_stations.controller;

import com.voltfind.backend_stations.dto.IpLocationDto;
import com.voltfind.backend_stations.service.ILocationService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/location")
@RequiredArgsConstructor
public class LocationController {

    private final ILocationService locationService;
    private final InternalSecretValidator secretValidator;

    @GetMapping(value = "/ip", produces = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<IpLocationDto> getLocationByIp(
            @RequestHeader(value = "X-Internal-Secret", required = false) String secretHeader,
            HttpServletRequest request) {
        secretValidator.validateOrThrow(secretHeader);
        String clientIp = extractClientIp(request);
        return ResponseEntity.ok(locationService.resolveLocationByIp(clientIp));
    }

    private String extractClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(xff)) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
