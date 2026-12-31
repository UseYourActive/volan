package com.volan.garage.bm.alert.entity;

/** The public values with which an app starts Firebase. */
public record FirebaseSettingsDO(
    String projectId, String applicationId, String apiKey, String senderId) {}
