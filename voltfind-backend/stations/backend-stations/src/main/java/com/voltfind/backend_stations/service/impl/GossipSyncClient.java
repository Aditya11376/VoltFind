package com.voltfind.backend_stations.service.impl;

import com.voltfind.backend_stations.dto.StationResponseDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.Arrays;
import java.util.List;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class GossipSyncClient {

    private final RestClient restClient;

    @Value("${app.cluster.peers:}")
    private String clusterPeersRaw;

    @Value("${app.internal.secret:}")
    private String internalSecret;

    public void broadcastStationsAsync(List<StationResponseDto> stations) {
        if (!StringUtils.hasText(clusterPeersRaw) || stations == null || stations.isEmpty()) {
            return;
        }

        List<String> peers = Arrays.stream(clusterPeersRaw.split(","))
                .map(String::trim)
                .filter(StringUtils::hasText)
                .toList();

        if (peers.isEmpty()) return;

        for (String peerBaseUrl : peers) {
            CompletableFuture.runAsync(() -> {
                try {
                    String target = peerBaseUrl.replaceAll("/+$", "") + "/internal/gossip/stations";
                    RestClient.RequestBodySpec req = restClient.post()
                            .uri(target)
                            .contentType(MediaType.APPLICATION_JSON);

                    if (StringUtils.hasText(internalSecret)) {
                        req.header("X-Internal-Secret", internalSecret);
                    }

                    req.body(stations).retrieve().toBodilessEntity();
                    log.debug("Gossip pushed {} stations to peer {}", stations.size(), peerBaseUrl);
                } catch (Exception ex) {
                    log.warn("Peer gossip failed for {}: {}", peerBaseUrl, ex.getMessage());
                }
            });
        }
    }
}
