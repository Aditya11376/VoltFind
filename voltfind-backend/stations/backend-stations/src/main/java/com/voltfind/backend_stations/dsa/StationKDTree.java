package com.voltfind.backend_stations.dsa;

import com.voltfind.backend_stations.entity.Station;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantReadWriteLock;

@Component
public class StationKDTree {

    private static final int MAX_RAM_STATIONS = 10_000;

    public record SearchResult(Station station, double distanceKm) {}

    private static final class Node {
        final Station station;
        final double lat;
        final double lon;
        final int axis; // 0 = latitude, 1 = longitude
        Node left;
        Node right;

        Node(Station station, int axis) {
            this.station = station;
            this.lat = station.getLatitude();
            this.lon = station.getLongitude();
            this.axis = axis;
        }
    }

    private final ReentrantReadWriteLock rwLock = new ReentrantReadWriteLock();
    private final Map<Long, Station> stationById = new ConcurrentHashMap<>();
    private final Set<String> activeCells = ConcurrentHashMap.newKeySet();
    private volatile Node root;

    public void rebuild(List<Station> stations) {
        rwLock.writeLock().lock();
        try {
            stationById.clear();
            activeCells.clear();
            List<Station> valid = sanitizeAndCap(stations);
            for (Station st : valid) {
                stationById.put(st.getId(), st);
                if (st.getCellKey() != null) {
                    activeCells.add(st.getCellKey());
                }
            }
            this.root = buildBalanced(valid, 0);
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    public void upsertBatch(List<Station> incoming) {
        if (incoming == null || incoming.isEmpty()) return;
        rwLock.writeLock().lock();
        try {
            for (Station st : incoming) {
                if (st != null && st.getId() != null && st.getLatitude() != null && st.getLongitude() != null) {
                    stationById.put(st.getId(), st);
                }
            }
            List<Station> all = sanitizeAndCap(new ArrayList<>(stationById.values()));
            if (all.size() < stationById.size()) {
                stationById.clear();
                for (Station st : all) {
                    stationById.put(st.getId(), st);
                }
            }
            activeCells.clear();
            for (Station st : all) {
                if (st.getCellKey() != null) {
                    activeCells.add(st.getCellKey());
                }
            }
            this.root = buildBalanced(all, 0);
        } finally {
            rwLock.writeLock().unlock();
        }
    }

    public List<SearchResult> findNearest(double queryLat, double queryLon, int requestedMask, double radiusKm, int limit) {
        int safeLimit = Math.max(1, Math.min(limit, 100));
        double safeRadius = radiusKm > 0 ? radiusKm : 50.0;

        rwLock.readLock().lock();
        try {
            if (root == null) {
                return List.of();
            }
            PriorityQueue<SearchResult> maxHeap = new PriorityQueue<>(
                    Comparator.comparingDouble(SearchResult::distanceKm).reversed()
            );
            searchRecursive(root, queryLat, queryLon, requestedMask, safeRadius, safeLimit, maxHeap);

            List<SearchResult> results = new ArrayList<>(maxHeap);
            results.sort(Comparator.comparingDouble(SearchResult::distanceKm));
            return results;
        } finally {
            rwLock.readLock().unlock();
        }
    }

    public Station findById(Long id) {
        return id == null ? null : stationById.get(id);
    }

    public int size() {
        return stationById.size();
    }

    public int activeCellCount() {
        return activeCells.size();
    }

    private List<Station> sanitizeAndCap(List<Station> input) {
        if (input == null || input.isEmpty()) return new ArrayList<>();
        List<Station> valid = new ArrayList<>();
        for (Station st : input) {
            if (st != null && st.getId() != null && st.getLatitude() != null && st.getLongitude() != null) {
                valid.add(st);
            }
        }
        if (valid.size() > MAX_RAM_STATIONS) {
            valid.sort(Comparator.comparing(
                    Station::getUpdatedAt,
                    Comparator.nullsFirst(Comparator.naturalOrder())
            ).reversed());
            return new ArrayList<>(valid.subList(0, MAX_RAM_STATIONS));
        }
        return valid;
    }

    private Node buildBalanced(List<Station> items, int depth) {
        if (items.isEmpty()) return null;
        int axis = depth % 2;
        items.sort(Comparator.comparingDouble(st -> axis == 0 ? st.getLatitude() : st.getLongitude()));
        int mid = items.size() / 2;

        Node node = new Node(items.get(mid), axis);
        node.left = buildBalanced(items.subList(0, mid), depth + 1);
        node.right = buildBalanced(items.subList(mid + 1, items.size()), depth + 1);
        return node;
    }

    private void searchRecursive(
            Node node,
            double qLat,
            double qLon,
            int requestedMask,
            double radiusKm,
            int limit,
            PriorityQueue<SearchResult> maxHeap
    ) {
        if (node == null) return;

        int mask = node.station.getConnectorMask() != null ? node.station.getConnectorMask() : 0;
        if (ConnectorBitmask.matches(mask, requestedMask)) {
            double dist = GeoHashUtil.haversineKm(qLat, qLon, node.lat, node.lon);
            if (dist <= radiusKm) {
                maxHeap.offer(new SearchResult(node.station, dist));
                if (maxHeap.size() > limit) {
                    maxHeap.poll();
                }
            }
        }

        double diff = node.axis == 0 ? (qLat - node.lat) : (qLon - node.lon);
        Node nearBranch = diff < 0 ? node.left : node.right;
        Node farBranch = diff < 0 ? node.right : node.left;

        searchRecursive(nearBranch, qLat, qLon, requestedMask, radiusKm, limit, maxHeap);

        double splitDistKm = node.axis == 0
                ? GeoHashUtil.haversineKm(qLat, qLon, node.lat, qLon)
                : GeoHashUtil.haversineKm(qLat, qLon, qLat, node.lon);

        double effectiveMax = maxHeap.size() < limit
                ? radiusKm
                : Math.min(radiusKm, maxHeap.peek().distanceKm());

        if (splitDistKm <= effectiveMax) {
            searchRecursive(farBranch, qLat, qLon, requestedMask, radiusKm, limit, maxHeap);
        }
    }
}
