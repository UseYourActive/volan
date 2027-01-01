package com.volan.garage.integration.google.entity;

import java.net.URI;
import java.security.PrivateKey;

/** The key of the service account with which we sign in at Google. */
public record GoogleKeyDO(
    String projectId, String account, URI tokenAddress, PrivateKey privateKey) {

  /** Without the key, so that it cannot get into a log by accident. */
  @Override
  public String toString() {
    return "GoogleKeyDO[projectId=" + projectId + "]";
  }
}
