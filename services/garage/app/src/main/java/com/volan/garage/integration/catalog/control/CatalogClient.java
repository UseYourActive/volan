package com.volan.garage.integration.catalog.control;

import com.volan.commons.web.RequestIdClientFilter;
import com.volan.garage.generated.contract.catalog.v1.ProductsApi;
import jakarta.ws.rs.Path;
import org.eclipse.microprofile.rest.client.annotation.RegisterProvider;
import org.eclipse.microprofile.rest.client.inject.RegisterRestClient;

/**
 * Made from the contract of the catalog, and so is its path. Address and time limits are settings.
 */
@Path("/catalog/v1/products/{sku}")
@RegisterRestClient(configKey = "catalog")
@RegisterProvider(RequestIdClientFilter.class)
public interface CatalogClient extends ProductsApi {}
