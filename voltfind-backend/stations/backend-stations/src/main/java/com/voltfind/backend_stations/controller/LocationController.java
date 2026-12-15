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

import java.util.List;

@RestController
@RequestMapping("/api/location")
@RequiredArgsConstructor
public class LocationController {

    private static final List<String> CLIENT_IP_HEADERS = List.of(
            "X-Voltfind-Client-Ip",
            "X-Nf-Client-Connection-Ip",
            "X-Vercel-Forwarded-For",
            "CF-Connecting-IP",
            "True-Client-IP",
            "X-Real-IP",
            "X-Forwarded-For"
    );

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
        for (String header : CLIENT_IP_HEADERS) {
            String value = request.getHeader(header);
            if (StringUtils.hasText(value)) {
                String first = value.split(",")[0].trim();
                if (StringUtils.hasText(first)) {
                    return first;
                }
            }
        }
        return request.getRemoteAddr();
    }
}
