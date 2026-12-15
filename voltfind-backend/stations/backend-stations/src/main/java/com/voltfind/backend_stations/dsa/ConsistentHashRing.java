package com.voltfind.backend_stations.dsa;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

public class ConsistentHashRing {

    private static final int VIRTUAL_NODES = 100;
    private final TreeMap<Long, String> ring = new TreeMap<>();

    public ConsistentHashRing(List<String> nodes) {
        if (nodes == null) return;
        for (String node : nodes) {
            if (node == null || node.isBlank()) continue;
            String trimmed = node.trim();
            for (int i = 0; i < VIRTUAL_NODES; i++) {
                ring.put(fnv1a64(trimmed + "#" + i), trimmed);
            }
        }
    }

    public String getTargetNode(String key) {
        if (ring.isEmpty() || key == null) return null;
        long hash = fnv1a64(key);
        Map.Entry<Long, String> entry = ring.ceilingEntry(hash);
        return entry != null ? entry.getValue() : ring.firstEntry().getValue();
    }

    private static long fnv1a64(String value) {
        byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
        long hash = 0xcbf29ce484222325L;
        for (byte b : bytes) {
            hash ^= (b & 0xff);
            hash *= 0x100000001b3L;
        }
        return hash;
    }
}
