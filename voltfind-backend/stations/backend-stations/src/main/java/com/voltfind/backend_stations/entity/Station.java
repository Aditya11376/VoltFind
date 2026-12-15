package com.voltfind.backend_stations.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(
        name = "stations",
        indexes = {
                @Index(name="idx_stations_town",columnList = "town"),
                @Index(name="idx_stations_cell_key",columnList = "cellKey"),
                @Index(name="idx_stations_coords",columnList = "latitude, longitude")

        }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Station {

    @Id
    private Long id;

    @Column(nullable = false)
    private String title;

    private String addressLine1;

    private String town;
    private String postcode;
    private String stateOrProvince;
    private String statusTitle;
    private String operatorTitle;

    @Column(nullable = false)
    private Double latitude;

    @Column(nullable = false)
    private Double longitude;

    @Column(nullable = false)
    @Builder.Default
    private Integer connectorMask=0;

    @Column(columnDefinition = "TEXT")
    private String connectionsJson;

    @Column(nullable = false,length=32)
    private String cellKey;

    @Column(nullable = false)
    private Instant updatedAt;

    @PrePersist
    @PreUpdate
    protected void onSave() {
        this.updatedAt = Instant.now();
        if (this.latitude != null && this.longitude != null) {
            this.cellKey = Math.round(this.latitude / 0.09) + ":" + Math.round(this.longitude / 0.09);
        }
        if (this.connectorMask == null) {
            this.connectorMask = 0;
        }
    }
}
