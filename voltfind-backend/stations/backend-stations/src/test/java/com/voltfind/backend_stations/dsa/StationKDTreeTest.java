package com.voltfind.backend_stations.dsa;

import com.voltfind.backend_stations.entity.Station;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class StationKDTreeTest {

    @Test
    void findsNearestStationsWithBitmaskAndRadiusPruning() {
        StationKDTree tree = new StationKDTree();

        Station cp = Station.builder()
                .id(1L).title("Connaught Place Hub").town("New Delhi")
                .latitude(28.6315).longitude(77.2167)
                .connectorMask(ConnectorBitmask.CCS | ConnectorBitmask.TYPE_2)
                .cellKey(GeoHashUtil.cellKey(28.6315, 77.2167))
                .build();

        Station noida = Station.builder()
                .id(2L).title("Noida Sec-18 Hub").town("Noida")
                .latitude(28.5708).longitude(77.3261)
                .connectorMask(ConnectorBitmask.TYPE_2)
                .cellKey(GeoHashUtil.cellKey(28.5708, 77.3261))
                .build();

        Station ghaziabad = Station.builder()
                .id(3L).title("Ghaziabad Raj Nagar").town("Ghaziabad")
                .latitude(28.6692).longitude(77.4538)
                .connectorMask(ConnectorBitmask.CCS | ConnectorBitmask.DC_FAST)
                .cellKey(GeoHashUtil.cellKey(28.6692, 77.4538))
                .build();

        Station mumbai = Station.builder()
                .id(4L).title("Mumbai BKC").town("Mumbai")
                .latitude(19.0658).longitude(72.8685)
                .connectorMask(ConnectorBitmask.CCS)
                .cellKey(GeoHashUtil.cellKey(19.0658, 72.8685))
                .build();

        tree.rebuild(List.of(cp, noida, ghaziabad, mumbai));

        // Query near Delhi with CCS filter (bitmask 2) and 50 km radius
        List<StationKDTree.SearchResult> ccsHits = tree.findNearest(28.6139, 77.2090, ConnectorBitmask.CCS, 50.0, 100);
        assertThat(ccsHits).hasSize(2);
        assertThat(ccsHits.get(0).station().getId()).isEqualTo(1L);
        assertThat(ccsHits.get(1).station().getId()).isEqualTo(3L);

        // Unfiltered query near Delhi within 50 km should include Noida too
        List<StationKDTree.SearchResult> allHits = tree.findNearest(28.6139, 77.2090, 0, 50.0, 100);
        assertThat(allHits).hasSize(3);
    }
}
