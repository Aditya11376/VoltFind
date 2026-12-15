package com.voltfind.backend_stations.dsa;

public final class GeoHashUtil {

    private static final double EARTH_RADIUS_KM = 6371.0;
    private static final double CELL_DEGREE_STEP = 0.09; // ~10 km grid cell

    private GeoHashUtil() {}

    public static String cellKey(double lat, double lon) {
        return Math.round(lat / CELL_DEGREE_STEP) + ":" + Math.round(lon / CELL_DEGREE_STEP);
    }

    public static double haversineKm(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}
