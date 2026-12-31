package com.volan.garage.api.messaging.shipment.boundary;

import io.smallrye.config.ConfigMapping;

@ConfigMapping(prefix = "shipments")
public interface ShipmentsConfig {

  String queueUrl();
}
