package com.voltfind.backend_stations.service;

import com.voltfind.backend_stations.dto.IpLocationDto;

public interface ILocationService {

    IpLocationDto resolveLocationByIp(String clientIp);
}
