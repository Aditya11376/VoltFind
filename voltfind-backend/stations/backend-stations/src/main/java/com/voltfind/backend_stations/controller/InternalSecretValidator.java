package com.voltfind.backend_stations.controller;

import com.voltfind.backend_stations.exception.UnauthorizedException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Component
public class InternalSecretValidator {

    @Value("${app.internal.secret:}")
    private String expectedSecret;

    public void validateOrThrow(String secretHeader) {
        if (!StringUtils.hasText(expectedSecret)) {
            return;
        }
        boolean authorized = secretHeader != null && MessageDigest.isEqual(
                expectedSecret.getBytes(StandardCharsets.UTF_8),
                secretHeader.getBytes(StandardCharsets.UTF_8)
        );
        if (!authorized) {
            throw new UnauthorizedException("Unauthorized: missing or invalid X-Internal-Secret");
        }
    }
}
