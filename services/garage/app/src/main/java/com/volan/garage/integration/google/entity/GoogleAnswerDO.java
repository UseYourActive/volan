package com.volan.garage.integration.google.entity;

import java.time.Duration;

/**
 * @param detail for the log: a status, a code of Google or the kind of a fault, never a text of
 *     Google, which could repeat what we sent
 * @param waitAtLeast so long Google wants to be left alone; zero when it did not say
 */
public record GoogleAnswerDO(GoogleAnswer answer, String detail, Duration waitAtLeast) {}
