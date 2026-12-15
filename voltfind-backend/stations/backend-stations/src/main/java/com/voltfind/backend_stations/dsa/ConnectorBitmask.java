package com.voltfind.backend_stations.dsa;

import com.voltfind.backend_stations.dto.ConnectionDto;

import java.util.List;
import java.util.Locale;

public final class ConnectorBitmask {

    public static final int TYPE_2 = 1;
    public static final int CCS = 2;
    public static final int CHADEMO = 4;
    public static final int DC_FAST = 8;

    private ConnectorBitmask() {}

    public static int fromRequest(String connectorType) {
        if (connectorType == null || connectorType.isBlank()) {
            return 0;
        }
        String normalized = connectorType.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "25", "type2", "type 2" -> TYPE_2;
            case "33", "ccs", "ccs2" -> CCS;
            case "2", "chademo" -> CHADEMO;
            case "dc", "dcfast", "dc fast" -> DC_FAST;
            default -> {
                int mask = 0;
                if (normalized.contains("type 2") || normalized.contains("type2")) mask |= TYPE_2;
                if (normalized.contains("ccs")) mask |= CCS;
                if (normalized.contains("chademo")) mask |= CHADEMO;
                if (normalized.contains("dc") || normalized.contains("fast")) mask |= DC_FAST;
                yield mask;
            }
        };
    }

    public static int fromConnections(List<ConnectionDto> connections) {
        if (connections == null || connections.isEmpty()) {
            return 0;
        }
        int mask = 0;
        for (ConnectionDto conn : connections) {
            if (conn == null) continue;
            String title = conn.connectionType() != null && conn.connectionType().title() != null
                    ? conn.connectionType().title().toLowerCase(Locale.ROOT)
                    : "";
            if (title.contains("type 2") || title.contains("type2") || title.contains("iec 62196-2")) {
                mask |= TYPE_2;
            }
            if (title.contains("ccs")) {
                mask |= CCS;
            }
            if (title.contains("chademo")) {
                mask |= CHADEMO;
            }
            if ((conn.powerKW() != null && conn.powerKW() >= 25.0) || title.contains("dc")) {
                mask |= DC_FAST;
            }
        }
        return mask;
    }

    public static boolean matches(int stationMask, int requestedMask) {
        return requestedMask == 0 || (stationMask & requestedMask) != 0;
    }
}
