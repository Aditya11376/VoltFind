package com.voltfind.backend_stations.repository;

import com.voltfind.backend_stations.entity.Station;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface StationRepository extends JpaRepository<Station, Long> {

    Page<Station> findByTownContainingIgnoreCaseOrTitleContainingIgnoreCase(
            String town,
            String title,
            Pageable pageable
    );

    List<Station> findByLatitudeBetweenAndLongitudeBetween(
            double minLat,
            double maxLat,
            double minLon,
            double maxLon
    );

    List<Station> findByCellKey(String cellKey);
}
